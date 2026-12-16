import type { Trail } from '../../trail/Trail';
import type { Trails } from '../../trail/Trails';
import { REGION_SURFACE } from '../../world/Region';
import { STEP_LAY_TRAIL, TASK_NEST, TASK_TRAIL } from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { SurfaceCells } from './LaborPlaces';
import { type TrailCells, trailUnder } from './TrailWalk';

/** A trail's point in a stone or a stem: the ants pass within this many cells of it. */
const NEAR_CELLS = 5;

/**
 * Laying a pheromone trail (MS-06, ADR-0070): a free ant walks the player's line from the
 * entrance, point by point, to its end, and goes home. In rain and while everyone is called
 * home it waits in the nest, and starts again after.
 */
export class TrailLaying implements Errand {
  readonly steps = [STEP_LAY_TRAIL] as const;
  readonly #kit: BrainKit;
  readonly #surface: SurfaceCells & TrailCells;

  constructor(kit: BrainKit, surface: SurfaceCells & TrailCells) {
    this.#kit = kit;
    this.#surface = surface;
  }

  /** Whether ant `i` has a trail to lay now. */
  called(i: number, { trails, sheltering }: BrainContext): boolean {
    return !sheltering && (trails?.has(this.#kit.agents.ids[i] ?? 0) ?? false);
  }

  /** Sends ant `i` to the beginning of its trail. */
  setOut(i: number, ctx: BrainContext): boolean {
    const { agents } = this.#kit;
    const trail = ctx.trails?.laidBy(agents.ids[i] ?? 0);
    if (!trail || !this.called(i, ctx)) return false;
    agents.task[i] = TASK_TRAIL;
    agents.patrolLeft[i] = trail.pointCount;
    this.#next(i, ctx);
    return true;
  }

  /** The laid trail ant `i` walks on now, or null. */
  under(i: number, trails: Trails | null): Trail | null {
    return trailUnder(i, this.#kit.moves, this.#surface, trails);
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    if (this.called(i, ctx)) return this.#kit.follow(i, budget, ctx, this);
    this.#home(i);
    return 0;
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    const { agents } = this.#kit;
    const trail = ctx.trails?.laidBy(agents.ids[i] ?? 0);
    if (trail) {
      trail.layTo(trail.reached[trail.pointCount - (agents.patrolLeft[i] ?? 0)] ?? 0);
      agents.patrolLeft[i] = Math.max(0, (agents.patrolLeft[i] ?? 0) - 1);
    }
    this.#next(i, ctx);
  }

  /** No way there: nobody can lay it. */
  blocked(i: number, _step: number, ctx: BrainContext): void {
    const { trails, events } = ctx;
    const trail = trails?.laidBy(this.#kit.agents.ids[i] ?? 0);
    if (trail) {
      trails?.end(trail);
      events.emit({ type: 'TrailEnded', slot: trail.slot, reason: 'blocked' });
    }
    this.#kit.abort(i);
  }

  face(): void {}

  finish(): void {}

  /** On to its next point; from the last one home, the trail laid. */
  #next(i: number, ctx: BrainContext): void {
    const { agents } = this.#kit;
    const ant = agents.ids[i] ?? 0;
    const trail = ctx.trails?.laidBy(ant);
    for (let left = agents.patrolLeft[i] ?? 0; trail && left > 0; left--) {
      agents.patrolLeft[i] = left;
      const k = (trail.pointCount - left) * 2;
      const x = trail.points[k] ?? 0;
      const cell = this.#surface.nearestWalkable(x, trail.points[k + 1] ?? 0, NEAR_CELLS);
      if (cell < 0) continue;
      this.#kit.goTo(i, STEP_LAY_TRAIL, REGION_SURFACE, cell);
      return;
    }
    if (trail && ctx.trails?.finish(ant)) ctx.events.emit({ type: 'TrailLaid', slot: trail.slot });
    this.#home(i);
  }

  #home(i: number): void {
    this.#kit.agents.task[i] = TASK_NEST;
    this.#kit.goHome(i);
  }
}
