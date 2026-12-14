import { REGION_SURFACE } from '../../world/Region';
import { STATE_RESTING, STEP_LEAVE, TASK_LEAVE } from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/** However long: the ant is gone before it counts down. */
const GONE_MS = Number.MAX_SAFE_INTEGER;

/**
 * Leaving for good (M2-03, ADR-0035): where nobody dies, a very old ant walks out into the
 * garden, far from the nest, and is gone when it gets there: it leaves the colony, and the
 * work frees its slot on the next step. In the rain it waits inside. With no way out it goes
 * from where it stands.
 */
export class Farewell implements Errand {
  readonly steps = [STEP_LEAVE] as const;
  readonly #kit: BrainKit;

  constructor(kit: BrainKit) {
    this.#kit = kit;
  }

  /** Sets out, unless the weather keeps the ants in; returns whether it did. */
  setOut(i: number, ctx: BrainContext): boolean {
    if (ctx.sheltering) return false;
    const kit = this.#kit;
    const places = kit.places;
    const far = places.leave && places.leave.length > 0 ? places.leave : places.patrol;
    kit.agents.task[i] = TASK_LEAVE;
    kit.goTo(i, STEP_LEAVE, REGION_SURFACE, kit.pick(far));
    return true;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    this.#go(i, ctx);
  }

  blocked(i: number, _step: number, ctx: BrainContext): void {
    this.#go(i, ctx);
  }

  face(): void {}

  finish(i: number, _step: number, ctx: BrainContext): void {
    this.#go(i, ctx);
  }

  /** It is gone: out of the colony, with a word for the ones who knew it. */
  #go(i: number, ctx: BrainContext): void {
    const agents = this.#kit.agents;
    // It stands still until its slot is freed.
    agents.state[i] = STATE_RESTING;
    agents.timerMs[i] = GONE_MS;
    const ant = agents.ants[i];
    if (ant) ctx.colony.lose(ant, 'farewell', ctx.bioMs, 0, ctx.events);
  }
}
