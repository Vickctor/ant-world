import { STATE_IDLE, STEP_DOZE, STEP_RETURN, STEP_WANDER } from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Staying in (M1-02, M1-12): strolling between the chambers and pausing, dozing at night and
 * in the midday rest, and coming home from a patrol. The queen keeps to her chamber. The brain
 * also hands it any step no other errand carries out.
 */
export class Lounging implements Errand {
  readonly steps = [STEP_WANDER, STEP_RETURN] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;

  constructor(kit: BrainKit, allocator: LaborAllocator) {
    this.#kit = kit;
    this.#allocator = allocator;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const balance = kit.balance;
    if (step === STEP_RETURN) {
      kit.rest(i, balance.scout.restMs);
    } else if (step !== STEP_WANDER) {
      agents.state[i] = STATE_IDLE;
    } else if (agents.caste(i) === 'queen') {
      kit.rest(i, balance.queenPauseMs);
    } else if (this.#dozes(ctx) && !this.#allocator.keepsAwake(agents, i, ctx.bioMs)) {
      // The young keep no daily rhythm (M2-02): they stroll on and nurse when wanted.
      agents.step[i] = STEP_DOZE;
      kit.rest(i, balance.dozeMs);
    } else {
      kit.rest(i, balance.workerPauseMs);
    }
  }

  /** At night, in the midday rest, and all winter long (M4-02b). */
  #dozes(ctx: BrainContext): boolean {
    return ctx.resting || ctx.colony.winterZone >= 0;
  }

  blocked(i: number): void {
    this.#kit.abort(i);
  }

  face(): void {}

  finish(i: number): void {
    this.#kit.agents.state[i] = STATE_IDLE;
  }
}
