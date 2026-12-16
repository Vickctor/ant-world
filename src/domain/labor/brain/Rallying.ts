import type { FoodItem } from '../../world/FoodItem';
import { REGION_SURFACE } from '../../world/Region';
import { STATE_IDLE, STEP_TO_RALLY, TASK_NEST, TASK_RALLY } from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { Foraging } from './Foraging';
import type { SurfaceCells } from './LaborPlaces';

/**
 * Answering the player's rally (MS-05, ADR-0063): an ant of it goes for the rally's food while
 * there is a place free around it, again and again; otherwise it walks about the place and
 * looks again. Called to a place, its ants take the food they find in its circle. The trips
 * are the foragers' own (`Foraging`), on the same job. When the rally is over it goes home.
 */
export class Rallying implements Errand {
  readonly steps = [STEP_TO_RALLY] as const;
  readonly #kit: BrainKit;
  readonly #planner: DemandPlanner;
  readonly #foraging: Foraging;
  readonly #surface: SurfaceCells;
  readonly #waitMs: readonly [number, number];
  readonly #pos = new Float32Array(3);

  constructor(parts: {
    readonly kit: BrainKit;
    readonly planner: DemandPlanner;
    readonly foraging: Foraging;
    readonly surface: SurfaceCells;
    readonly waitMs: readonly [number, number];
  }) {
    this.#kit = parts.kit;
    this.#planner = parts.planner;
    this.#foraging = parts.foraging;
    this.#surface = parts.surface;
    this.#waitMs = parts.waitMs;
  }

  /** Whether ant `i` is called now. */
  called(i: number, ctx: BrainContext): boolean {
    return !ctx.sheltering && (ctx.call?.has(this.#kit.agents.ids[i] ?? 0) ?? false);
  }

  /** Sends called ant `i` for the food, or to the place; false when it found no way there. */
  setOut(i: number, ctx: BrainContext): boolean {
    const { agents } = this.#kit;
    agents.task[i] = TASK_RALLY;
    const item = this.#food(i, ctx);
    if (!(item && this.#claim(i, item, ctx))) this.#toPlace(i, ctx);
    if (agents.state[i] !== STATE_IDLE) return true;
    this.#leave(i, ctx);
    return false;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    if (!this.called(i, ctx)) {
      kit.agents.task[i] = TASK_NEST;
      kit.goHome(i);
      return 0;
    }
    return kit.follow(i, budget, ctx, this);
  }

  arrive(i: number): void {
    this.#kit.rest(i, this.#waitMs);
  }

  blocked(i: number, _step: number, ctx: BrainContext): void {
    this.#leave(i, ctx);
    this.#kit.abort(i);
  }

  face(): void {}

  finish(): void {}

  #leave(i: number, ctx: BrainContext): void {
    ctx.call?.drop(this.#kit.agents.ids[i] ?? 0);
  }

  /** The food the rally is for, or, at its place, the nearest to its middle in the circle. */
  #food(i: number, ctx: BrainContext): FoodItem | null {
    const call = ctx.call?.call;
    if (!call) return null;
    if (call.item !== null) {
      const item = ctx.food.byId(call.item);
      return item && usable(item, ctx) ? item : null;
    }
    const there = this.#isThere(i, call);
    let best: FoodItem | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    for (const item of ctx.food.items) {
      const away = Math.hypot(item.x - call.x, item.z - call.z);
      if (away >= nearest || !ctx.call?.wants(item) || !usable(item, ctx)) continue;
      // Food nobody knows of yet is found by an ant that has got there.
      if (!there && !this.#kit.jobs.find('haul', item.id)) continue;
      best = item;
      nearest = away;
    }
    return best;
  }

  #isThere(i: number, call: { readonly x: number; readonly z: number; readonly radiusMm: number }) {
    const { moves } = this.#kit;
    if (moves.region[i] !== REGION_SURFACE) return false;
    moves.position(i, this.#pos, 0);
    const away = Math.hypot((this.#pos[0] ?? 0) - call.x, (this.#pos[2] ?? 0) - call.z);
    return away <= call.radiusMm;
  }

  /** Takes a place at `item` (the player or the ant found it: the colony knows it now). */
  #claim(i: number, item: FoodItem, ctx: BrainContext): boolean {
    const { agents, jobs } = this.#kit;
    let job = jobs.find('haul', item.id);
    if (!job) {
      job = jobs.post('haul', item.id, this.#planner.slotsFor(item, true));
      ctx.events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
    }
    if (!jobs.claim(job)) return false;
    agents.job[i] = job.id;
    agents.item[i] = item.id;
    agents.tripStart[i] = ctx.simMs;
    this.#foraging.goToFood(i, ctx);
    return true;
  }

  /** Off to a spot of its own in the circle. */
  #toPlace(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const call = ctx.call?.call;
    if (!call) return;
    const angle = kit.rng.float() * 2 * Math.PI;
    const r = call.radiusMm * Math.sqrt(kit.rng.float());
    const cell = this.#surface.nearestWalkable(
      call.x + Math.cos(angle) * r,
      call.z + Math.sin(angle) * r,
      Math.ceil(call.radiusMm / this.#surface.cellMm),
    );
    if (cell < 0) kit.abort(i);
    else kit.goTo(i, STEP_TO_RALLY, REGION_SURFACE, cell);
  }
}

function usable(item: FoodItem, ctx: BrainContext): boolean {
  return !item.spoiled && !item.eaten && !ctx.marks?.covers('avoid', item.x, item.z);
}
