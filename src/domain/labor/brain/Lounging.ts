import { REGION_NEST } from '../../world/Region';
import {
  STATE_IDLE,
  STEP_DOZE,
  STEP_RETURN,
  STEP_SETTLE,
  STEP_WANDER,
  TASK_NEST,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Staying in (M1-02, M1-12): strolling between the chambers and pausing, dozing at night and
 * in the midday rest, and coming home from a patrol. The queen keeps to her chamber. The brain
 * also hands it any step no other errand carries out.
 *
 * In a big colony (M8-05, ADR-0149) most of those with nothing to do stand: come to a chamber,
 * one looks for a free place on its walls, rests there, and asks for work now and then without
 * walking off. A colony that is not so big lives as it did, to the last random draw.
 */
export class Lounging implements Errand {
  readonly steps = [STEP_WANDER, STEP_RETURN, STEP_SETTLE] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;

  constructor(kit: BrainKit, allocator: LaborAllocator) {
    this.#kit = kit;
    this.#allocator = allocator;
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    if (step === STEP_SETTLE) return this.#settle(i, budget, ctx);
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const balance = kit.balance;
    const nested = step === STEP_RETURN || step === STEP_WANDER;
    if (nested && this.#crowded(ctx) && agents.caste(i) !== 'queen') {
      agents.step[i] = STEP_SETTLE;
    } else if (step === STEP_RETURN) {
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

  /**
   * Where the workers with nothing to do stroll: in winter, the colony's chamber (M4-02b); most
   * to a rest chamber, if the colony has one (M8-23).
   */
  floor({ colony }: BrainContext): readonly number[] {
    const places = this.#kit.places;
    const floor = colony.winterZone < 0 ? null : places.chambers?.[colony.winterZone];
    if (floor && floor.length > 0) return floor;
    const { rest = [] } = places;
    const { rng, balance } = this.#kit;
    return rest.length > 0 && rng.float() < balance.rest.chamberShare ? rest : places.home;
  }

  /**
   * Ant `i`, with nothing to do, rests on where it stands (M8-05). In winter each walks to the
   * colony's chamber anew.
   */
  stays(i: number, ctx: BrainContext): boolean {
    if (!this.#crowded(ctx) || ctx.colony.winterZone >= 0) return false;
    const { agents, moves, balance, rng } = this.#kit;
    const step = agents.step[i];
    if (moves.region[i] !== REGION_NEST || (step !== STEP_SETTLE && step !== STEP_DOZE)) {
      return false;
    }
    if (rng.float() < (balance.rest.from / ctx.colony.population.size) ** 2) return false;
    agents.step[i] = STEP_SETTLE;
    this.#restHere(i, ctx);
    return true;
  }

  #crowded({ colony }: BrainContext): boolean {
    return colony.population.size > this.#kit.balance.rest.from;
  }

  /** One tick on the way to a free place: from cell to cell at random, for a while at most. */
  #settle(i: number, budget: number, ctx: BrainContext): number {
    const { moves, route, rng, balance } = this.#kit;
    if (!moves.hasTarget(i)) {
      if (route.alone(i) || rng.float() * balance.rest.steps < 1) {
        this.#restHere(i, ctx);
        return 0;
      }
      route.sidestep(i, rng.float());
      if (!moves.hasTarget(i)) return 0;
    }
    moves.move(i, budget);
    return 1;
  }

  /** A scout's rest is as long as ever; the others doze at night, or stand for a little. */
  #restHere(i: number, ctx: BrainContext): void {
    const { agents, balance } = this.#kit;
    if (agents.task[i] !== TASK_NEST) {
      this.#kit.rest(i, balance.scout.restMs);
    } else if (this.#dozes(ctx) && !this.#allocator.keepsAwake(agents, i, ctx.bioMs)) {
      agents.step[i] = STEP_DOZE;
      this.#kit.rest(i, balance.dozeMs);
    } else {
      this.#kit.rest(i, balance.rest.pauseMs);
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
