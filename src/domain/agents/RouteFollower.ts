import { UNREACHABLE } from '../nav/NavGraph';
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

/**
 * Each ant's way to its goal (docs/ARCHITECTURE.md "Navigáció"): down the shared distance
 * field of the goal cell, through the portal when the goal lies in another region, looking a
 * few cells ahead on the surface for straight lines. A goal may have a stop radius around a
 * point (the edge of a piece of food): the ant stops as soon as it is within it.
 *
 * Per-ant state is typed arrays; walking allocates nothing.
 */
export class RouteFollower {
  readonly count: number;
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
  readonly #pos = new Float32Array(3);

  constructor(moves: Locomotion, paths: Pathfinder, lookaheadCells: number) {
    this.count = moves.count;
    this.#moves = moves;
    this.#paths = paths;
    this.#lookaheadCells = lookaheadCells;
    this.goalRegion = new Uint8Array(this.count);
    this.goalCell = new Int32Array(this.count);
    this.stop = new Float32Array(this.count * 3);
    this.tieBreak = new Uint32Array(this.count);
    this.generation = new Uint16Array(this.count);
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
    this.#moves.target[i] = -1;
  }

  /**
   * Walks ant `i` up to `budgetMm` towards its goal. Returns whether it walked (`walked[0]`
   * is set to 1 when it moved at all) and how the step ended.
   */
  walk(i: number, budgetMm: number, walked: Uint8Array): RouteStatus {
    const moves = this.#moves;
    walked[0] = 0;
    let budget = budgetMm;
    for (let d = 0; d < MAX_DECISIONS && budget > 0; d++) {
      if (!moves.hasTarget(i)) {
        const status = this.#decide(i);
        if (status !== ROUTE_WALKING) return status;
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
      moves.target[i] = -1;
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
        moves.setTarget(i, next);
        return ROUTE_WALKING;
      }
      if (cell === goal) return ROUTE_ARRIVED;
      if (field.get(cell) >= UNREACHABLE) return ROUTE_BLOCKED;
      return ROUTE_ARRIVED;
    }
    return ROUTE_WALKING;
  }

  #stopDistance(i: number): number {
    this.#moves.position(i, this.#pos, 0);
    return Math.hypot(
      (this.#pos[0] ?? 0) - (this.stop[i * 3] ?? 0),
      (this.#pos[2] ?? 0) - (this.stop[i * 3 + 1] ?? 0),
    );
  }
}
