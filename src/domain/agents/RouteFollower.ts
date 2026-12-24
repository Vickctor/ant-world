import type { DistanceField } from '../nav/DistanceField';
import { ANCHOR_FLOATS, UNREACHABLE } from '../nav/NavGraph';
import type { Occupancy } from '../nav/Occupancy';
import type { Pathfinder, WayFrom } from '../nav/Pathfinder';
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
/** `#decide` tries again (the ant just crossed a portal). */
const DECIDE_AGAIN = -1;

/** Crowding (M1-11): who counts where, and how long a blocked ant waits before it pushes. */
export interface RouteCrowding {
  readonly occupancy: Occupancy;
  readonly patienceMs: number;
}

/**
 * Moves a goal on a coarse region onto a finer one there, when it can (the 20 m forest's
 * fine regions, M7-02c2c2): writes the fine region and cell into `out`.
 */
export interface GoalRefiner {
  /** The coarse region whose goals it refines. */
  readonly parent: RegionId;
  refine(x: number, z: number, out: { region: RegionId; cell: number }): boolean;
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
  readonly #refiner: GoalRefiner | null;
  readonly #fine = { region: 0, cell: 0 };
  readonly #way: WayFrom = { cell: 0, goal: 0, x: 0, z: 0 };
  /** May the ant being walked push into a full cell now (its turn this tick)? */
  #mayPush = true;

  constructor(
    moves: Locomotion,
    paths: Pathfinder,
    lookaheadCells: number,
    crowding: RouteCrowding | null = null,
    refiner: GoalRefiner | null = null,
  ) {
    this.#refiner = refiner;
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

  /**
   * Sends ant `i` towards `cell`, to stop within `radiusMm` of (x, z). A goal on the 20 m
   * forest's coarse grid moves onto the fine grid there when it can (M7-02c2c2).
   */
  setGoalNear(
    i: number,
    region: RegionId,
    cell: number,
    x: number,
    z: number,
    radiusMm: number,
    tieBreak: number,
  ): void {
    const fine = this.#refine(region, cell, x, z, radiusMm);
    this.goalRegion[i] = fine ? this.#fine.region : region;
    this.goalCell[i] = fine ? this.#fine.cell : cell;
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

  /** Whether ant `i` has its cell to itself (M8-05); without crowding, always. */
  alone(i: number): boolean {
    const occupancy = this.#crowding?.occupancy;
    const region = (this.#moves.region[i] ?? REGION_NEST) as RegionId;
    return !occupancy || occupancy.count(region, this.#moves.cell[i] ?? -1) <= 1;
  }

  /** Turns ant `i` to the emptiest cell beside it, of equals by `draw` (0 … 1). */
  sidestep(i: number, draw: number): void {
    const region = (this.#moves.region[i] ?? REGION_NEST) as RegionId;
    const n = this.#paths
      .graph(region)
      .neighbors(this.#moves.cell[i] ?? 0, this.#neighbours, this.#costs);
    let best = -1;
    let fewest = Number.POSITIVE_INFINITY;
    for (let k = 0; k < n; k++) {
      const cell = this.#neighbours[(k + Math.floor(draw * n)) % n] ?? -1;
      const there = this.#crowding?.occupancy.count(region, cell) ?? 0;
      if (there >= fewest) continue;
      best = cell;
      fewest = there;
    }
    if (best >= 0) this.#moves.setTarget(i, best);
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

  /** Whether the goal moved onto a fine region (`#fine`): at its stop, or its cell's middle. */
  #refine(region: RegionId, cell: number, x: number, z: number, radiusMm: number): boolean {
    const refiner = this.#refiner;
    if (!refiner || region !== refiner.parent) return false;
    if (radiusMm > 0) return refiner.refine(x, z, this.#fine);
    this.#paths.graph(region).anchor(cell, this.#anchor, 0);
    return refiner.refine(this.#anchor[0] ?? 0, this.#anchor[2] ?? 0, this.#fine);
  }

  /** Marks a jump of ant `i` for the view. */
  bump(i: number): void {
    this.generation[i] = ((this.generation[i] ?? 0) + 1) & 0xffff;
  }

  /** Picks ant `i`'s next target cell, or says why it stops. */
  #decide(i: number): RouteStatus {
    for (let attempt = 0; attempt < 2; attempt++) {
      const status = this.#decideOnce(i);
      if (status !== DECIDE_AGAIN) return status;
    }
    return ROUTE_WALKING;
  }

  /** One try of `#decide`: `DECIDE_AGAIN` when the ant just crossed a portal. */
  #decideOnce(i: number): RouteStatus | typeof DECIDE_AGAIN {
    const region = (this.#moves.region[i] ?? REGION_SURFACE) as RegionId;
    const goalRegion = (this.goalRegion[i] ?? REGION_SURFACE) as RegionId;
    const cell = this.#moves.cell[i] ?? 0;
    let steps = region === REGION_SURFACE ? this.#lookaheadCells : 1;
    if (region !== goalRegion) return this.#towardPortal(i, region, goalRegion, cell, steps);
    const radius = this.stop[i * 3 + 2] ?? 0;
    if (radius > 0) {
      const distance = this.#stopDistance(i);
      if (distance <= radius) return ROUTE_ARRIVED;
      if (distance <= radius + SLOW_DOWN_MM) steps = 1;
    }
    const status = this.#stepDown(i, region, cell, this.goalCell[i] ?? 0, steps);
    return status === ROUTE_ARRIVED && radius > 0 ? this.#onToStop(i, region, cell) : status;
  }

  /**
   * At its goal cell on coarse open ground (M7-02c2c1), still short of its stop: straight on to
   * it, within the cell. Anywhere else it has arrived.
   */
  #onToStop(i: number, region: RegionId, cell: number): RouteStatus {
    if (cell !== this.goalCell[i] || !this.#paths.graph(region).open) return ROUTE_ARRIVED;
    this.#moves.aimAt(i, cell, this.stop[i * 3] ?? 0, this.stop[i * 3 + 1] ?? 0);
    return ROUTE_WALKING;
  }

  /** Ant `i` in another region than its goal: through the portal, or on towards it. */
  #towardPortal(
    i: number,
    region: RegionId,
    goalRegion: RegionId,
    cell: number,
    steps: number,
  ): RouteStatus | typeof DECIDE_AGAIN {
    this.#aim(i, goalRegion);
    const aim = this.#anchor;
    const way = this.#way;
    way.cell = cell;
    way.goal = this.goalCell[i] ?? 0;
    this.#moves.position(i, this.#pos, 0);
    way.x = this.#pos[0] ?? 0;
    way.z = this.#pos[2] ?? 0;
    const portal = this.#paths.portalToward(region, goalRegion, aim[0] ?? 0, aim[2] ?? 0, way);
    if (!portal) return ROUTE_BLOCKED;
    if (cell === portal.here.cell) {
      this.#moves.teleport(i, portal.there.region, portal.there.cell);
      this.bump(i);
      return DECIDE_AGAIN;
    }
    return this.#stepDown(i, region, cell, portal.here.cell, steps);
  }

  /** Sets ant `i`'s next target down the field of `goal` (looking `steps` cells ahead). */
  #stepDown(i: number, region: RegionId, cell: number, goal: number, steps: number): RouteStatus {
    const field = this.#paths.field(region, goal);
    const next = this.#paths.lookahead(region, cell, field, this.tieBreak[i] ?? 0, steps);
    if (next >= 0) {
      const room = this.#room(i, region, cell, goal, next, field);
      if (room >= 0) this.#moves.setTarget(i, room);
      return ROUTE_WALKING;
    }
    if (cell === goal) return ROUTE_ARRIVED;
    if (field.get(cell) >= UNREACHABLE) return ROUTE_BLOCKED;
    return ROUTE_ARRIVED;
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
      const level = asideLevel(region, c, here, field, extra, occupancy);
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

  /**
   * Where ant `i`'s goal lies on the garden's ground, into the anchor buffer: its cell, or for
   * the nest the entrance. Of several ways out of the fine forest it takes the nearest.
   */
  #aim(i: number, goalRegion: RegionId): void {
    if (goalRegion === REGION_NEST) {
      const door = this.#paths.portalBetween(REGION_SURFACE, REGION_NEST);
      this.#paths.graph(REGION_SURFACE).anchor(door?.here.cell ?? 0, this.#anchor, 0);
    } else this.#paths.graph(goalRegion).anchor(this.goalCell[i] ?? 0, this.#anchor, 0);
  }

  #stopDistance(i: number): number {
    this.#moves.position(i, this.#pos, 0);
    return Math.hypot(
      (this.#pos[0] ?? 0) - (this.stop[i * 3] ?? 0),
      (this.#pos[2] ?? 0) - (this.stop[i * 3 + 1] ?? 0),
    );
  }
}

/**
 * How neighbour `c` serves as a way aside from a cell `here` away from the goal: 0 closer to the
 * goal, 1 as far, 2 not at all (no cell, full, cut off or farther).
 */
function asideLevel(
  region: RegionId,
  c: number,
  here: number,
  field: DistanceField,
  extra: Uint8Array | null,
  occupancy: Occupancy,
): number {
  if (c < 0 || !occupancy.free(region, c)) return 2;
  const left = field.get(c);
  if (left >= UNREACHABLE) return 2;
  const d = extra ? left + (extra[c] ?? 0) : left;
  return d < here ? 0 : d === here ? 1 : 2;
}
