import type { DistanceField } from '../nav/DistanceField';
import { ANCHOR_FLOATS, UNREACHABLE } from '../nav/NavGraph';
import type { Occupancy } from '../nav/Occupancy';
import type { Pathfinder } from '../nav/Pathfinder';
import { REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import type { Locomotion } from './Locomotion';

/** What a walk step ended in. */
export const ROUTE_WALKING = 0;
/** At the goal cell, or within its stop radius. */
export const ROUTE_ARRIVED = 1;
/** No way there (the goal is cut off, or no portal leads to its region). */
export const ROUTE_BLOCKED = 2;
export type RouteStatus = typeof ROUTE_WALKING | typeof ROUTE_ARRIVED | typeof ROUTE_BLOCKED;

/** Decisions per ant and tick at most: reaching a cell, crossing a portal, a new target. */
const MAX_DECISIONS = 4;
/** Within this much of its stop radius an ant looks only one cell ahead, so it stops near it. */
const SLOW_DOWN_MM = 15;
/** Most neighbours of a cell (the nest's 18-neighbourhood; the surface has 8). */
const MAX_NEIGHBOURS = 32;
/** Spreads the ants' turns to push through over the patience window (golden ratio). */
const TURN_SPREAD = 0.618_034;

/** Crowding (M1-11): who counts where, and how long a blocked ant waits before it pushes. */
export interface RouteCrowding {
  readonly occupancy: Occupancy;
  readonly patienceMs: number;
}

/**
 * Each ant's way to its goal (docs/ARCHITECTURE.md "Navigáció"): down the shared distance
 * field of the goal cell, through the portal when the goal lies in another region, looking a
 * few cells ahead on the surface for straight lines. A goal may have a stop radius around a
 * point (the edge of a piece of food): the ant stops as soon as it is within it.
 *
 * In a crowd (M1-11, docs/ARCHITECTURE.md "Torlódás") an ant does not walk into a full cell:
 * it takes another one that still leads on, keeping right, or steps aside to its right, or
 * waits. Once per patience window, at a moment of its own, a waiting ant pushes through
 * anyway, so nobody waits for ever (no deadlock). The window follows the simulation clock, so
 * a load goes on exactly as before without saving anything. Goal cells (a chamber floor, the
 * entrance) are never full: everyone may arrive.
 *
 * Per-ant state is typed arrays; walking allocates nothing.
 */
export class RouteFollower {
  readonly goalRegion: Uint8Array;
  readonly goalCell: Int32Array;
  /** The stop point (x, z in the goal region, mm) and radius; radius 0: the goal cell itself. */
  readonly stop: Float32Array;
  /** Picks among equally good next cells, so ants spread over parallel lanes. */
  readonly tieBreak: Uint32Array;
  /** Changes when an ant jumps (a portal, a fill): the view does not interpolate across it. */
  readonly generation: Uint16Array;
  readonly #moves: Locomotion;
  readonly #paths: Pathfinder;
  readonly #lookaheadCells: number;
  readonly #crowding: RouteCrowding | null;
  readonly #pos = new Float32Array(3);
  readonly #anchor = new Float32Array(ANCHOR_FLOATS);
  readonly #neighbours = new Int32Array(MAX_NEIGHBOURS);
  readonly #costs = new Uint8Array(MAX_NEIGHBOURS);
  /** May the ant being walked push into a full cell now (its turn this tick)? */
  #mayPush = true;

  constructor(
    moves: Locomotion,
    paths: Pathfinder,
    lookaheadCells: number,
    crowding: RouteCrowding | null = null,
  ) {
    this.#moves = moves;
    this.#paths = paths;
    this.#lookaheadCells = lookaheadCells;
    this.#crowding = crowding;
    const slots = moves.capacity;
    this.goalRegion = new Uint8Array(slots);
    this.goalCell = new Int32Array(slots);
    this.stop = new Float32Array(slots * 3);
    this.tieBreak = new Uint32Array(slots);
    this.generation = new Uint16Array(slots);
  }

  /** Ants now: the moves' count, which grows with the colony (M2-01). */
  get count(): number {
    return this.#moves.count;
  }

  /** Sends ant `i` to `cell` of `region`. */
  setGoal(i: number, region: RegionId, cell: number, tieBreak: number): void {
    this.setGoalNear(i, region, cell, 0, 0, 0, tieBreak);
  }

  /** Sends ant `i` towards `cell`, to stop within `radiusMm` of (x, z). */
  setGoalNear(
    i: number,
    region: RegionId,
    cell: number,
    x: number,
    z: number,
    radiusMm: number,
    tieBreak: number,
  ): void {
    this.goalRegion[i] = region;
    this.goalCell[i] = cell;
    this.stop[i * 3] = x;
    this.stop[i * 3 + 1] = z;
    this.stop[i * 3 + 2] = radiusMm;
    this.tieBreak[i] = tieBreak >>> 0;
    this.#moves.clearTarget(i);
  }

  /**
   * Walks ant `i` up to `budgetMm` towards its goal. Returns whether it walked (`walked[0]`
   * is set to 1 when it moved at all) and how the step ended. `nowMs` and `dtMs` (simulation
   * time at the step and its length) give a blocked ant its turn to push through.
   */
  walk(i: number, budgetMm: number, walked: Uint8Array, nowMs = 0, dtMs = 0): RouteStatus {
    const moves = this.#moves;
    walked[0] = 0;
    this.#mayPush = this.#turnToPush(i, nowMs, dtMs);
    let budget = budgetMm;
    for (let d = 0; d < MAX_DECISIONS && budget > 0; d++) {
      if (!moves.hasTarget(i)) {
        const status = this.#decide(i);
        if (status !== ROUTE_WALKING) return status;
        // Waiting for room ahead.
        if (!moves.hasTarget(i)) return ROUTE_WALKING;
      }
      budget = moves.move(i, budget);
      walked[0] = 1;
    }
    return ROUTE_WALKING;
  }

  /** An ant whose cell was filled in moves to the nearest free spot, or to the entrance. */
  keepOnGround(i: number): void {
    const moves = this.#moves;
    const region = (moves.region[i] ?? REGION_SURFACE) as RegionId;
    const graph = this.#paths.graph(region);
    const cell = moves.cell[i] ?? 0;
    const target = moves.target[i] ?? -1;
    if (target >= 0 && !graph.isWalkable(target)) {
      moves.clearTarget(i);
    }
    if (graph.isWalkable(cell)) return;
    const portal = this.#paths.portalBetween(REGION_NEST, REGION_SURFACE);
    const fallback = region === REGION_NEST && portal ? portal.here.cell : cell;
    moves.place(i, region, fallback, 0);
    this.bump(i);
  }

  /** Marks a jump of ant `i` for the view. */
  bump(i: number): void {
    this.generation[i] = ((this.generation[i] ?? 0) + 1) & 0xffff;
  }

  /** Whether ant `i` is within its stop radius (in the goal region). */
  withinStop(i: number): boolean {
    const radius = this.stop[i * 3 + 2] ?? 0;
    if (radius <= 0 || this.#moves.region[i] !== this.goalRegion[i]) return false;
    return this.#stopDistance(i) <= radius;
  }

  /** Picks ant `i`'s next target cell, or says why it stops. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #decide(i: number): RouteStatus {
    const moves = this.#moves;
    for (let attempt = 0; attempt < 2; attempt++) {
      const region = (moves.region[i] ?? REGION_SURFACE) as RegionId;
      const goalRegion = (this.goalRegion[i] ?? REGION_SURFACE) as RegionId;
      const cell = moves.cell[i] ?? 0;
      let goal = this.goalCell[i] ?? 0;
      let steps = region === REGION_SURFACE ? this.#lookaheadCells : 1;
      if (region !== goalRegion) {
        const portal = this.#paths.portalBetween(region, goalRegion);
        if (!portal) return ROUTE_BLOCKED;
        if (cell === portal.here.cell) {
          moves.teleport(i, portal.there.region, portal.there.cell);
          this.bump(i);
          continue;
        }
        goal = portal.here.cell;
      } else {
        const radius = this.stop[i * 3 + 2] ?? 0;
        if (radius > 0) {
          const distance = this.#stopDistance(i);
          if (distance <= radius) return ROUTE_ARRIVED;
          if (distance <= radius + SLOW_DOWN_MM) steps = 1;
        }
      }
      const field = this.#paths.field(region, goal);
      const next = this.#paths.lookahead(region, cell, field, this.tieBreak[i] ?? 0, steps);
      if (next >= 0) {
        const room = this.#room(i, region, cell, goal, next, field);
        if (room >= 0) moves.setTarget(i, room);
        return ROUTE_WALKING;
      }
      if (cell === goal) return ROUTE_ARRIVED;
      if (field.get(cell) >= UNREACHABLE) return ROUTE_BLOCKED;
      return ROUTE_ARRIVED;
    }
    return ROUTE_WALKING;
  }

  /**
   * Where ant `i` may walk instead of `next` when cells are full: `next` itself when it has
   * room (or is the goal), else the next cell down the field, else a free cell that still
   * leads on, else one beside it at the same distance (each the farthest to its right); −1
   * to wait. On its turn it pushes into `next`.
   */
  #room(
    i: number,
    region: RegionId,
    cell: number,
    goal: number,
    next: number,
    field: DistanceField,
  ): number {
    const crowding = this.#crowding;
    if (!crowding || next === goal) return next;
    const occupancy = crowding.occupancy;
    if (occupancy.free(region, next)) return next;
    const step = this.#paths.nextStep(region, cell, field, this.tieBreak[i] ?? 0);
    if (step >= 0 && step !== next && (step === goal || occupancy.free(region, step))) return step;
    const aside = this.#aside(i, region, cell, field, occupancy);
    if (aside >= 0) return aside;
    return this.#mayPush ? next : -1;
  }

  /** A free neighbour of `cell` that leads on (or, failing that, keeps the distance), rightmost. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #aside(
    i: number,
    region: RegionId,
    cell: number,
    field: DistanceField,
    occupancy: Occupancy,
  ): number {
    const graph = this.#paths.graph(region);
    const extra = graph.cellCost;
    const here = field.get(cell);
    const n = graph.neighbors(cell, this.#neighbours, this.#costs);
    let best = -1;
    let bestLevel = 2;
    let bestRight = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < n; k++) {
      const c = this.#neighbours[k] ?? -1;
      if (c < 0 || !occupancy.free(region, c)) continue;
      const left = field.get(c);
      if (left >= UNREACHABLE) continue;
      const d = extra ? left + (extra[c] ?? 0) : left;
      // 0: closer to the goal; 1: as far; others never.
      const level = d < here ? 0 : d === here ? 1 : 2;
      if (level > 1 || level > bestLevel) continue;
      graph.anchor(c, this.#anchor, 0);
      const right = this.#moves.rightOf(
        i,
        this.#anchor[0] ?? 0,
        this.#anchor[1] ?? 0,
        this.#anchor[2] ?? 0,
      );
      if (level < bestLevel || right > bestRight) {
        best = c;
        bestLevel = level;
        bestRight = right;
      }
    }
    return best;
  }

  /**
   * Whether ant `i` may push into a full cell in the step from `nowMs − dtMs` to `nowMs`: once
   * per patience window, at a moment of its own within it. Without a clock it always may.
   */
  #turnToPush(i: number, nowMs: number, dtMs: number): boolean {
    const crowding = this.#crowding;
    if (!crowding || !(dtMs > 0)) return true;
    const span = crowding.patienceMs;
    const offset = ((i * TURN_SPREAD) % 1) * span;
    return Math.floor((nowMs + offset) / span) !== Math.floor((nowMs - dtMs + offset) / span);
  }

  #stopDistance(i: number): number {
    this.#moves.position(i, this.#pos, 0);
    return Math.hypot(
      (this.#pos[0] ?? 0) - (this.stop[i * 3] ?? 0),
      (this.#pos[2] ?? 0) - (this.stop[i * 3 + 1] ?? 0),
    );
  }
}
