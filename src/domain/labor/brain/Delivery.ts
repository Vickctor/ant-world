import { mg } from '../../core/units';
import {
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WATER,
  carryCode,
  STEP_TO_STORE,
  STEP_UNLOAD,
  TASK_TEND,
} from '../AntAgents';
import { depositRest } from '../carriedRest';
import type { TripStats } from '../TripStats';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { Foraging } from './Foraging';
import type { Tending } from './Tending';

const CARRY_APHID = carryCode('aphid');

/**
 * Handing over at home (M1-06): to the store chamber with what it carries, and only there does
 * it count in the stores; the inedible part stays as waste. Then the trip's own errand decides
 * what comes next: back to the aphids, or another trip to the food.
 */
export class Delivery implements Errand {
  readonly steps = [STEP_TO_STORE, STEP_UNLOAD] as const;
  readonly #kit: BrainKit;
  readonly #ops: WorldOps;
  readonly #trips: TripStats;
  readonly #foraging: Foraging;
  readonly #tending: Tending;

  constructor(parts: {
    readonly kit: BrainKit;
    readonly ops: WorldOps;
    readonly trips: TripStats;
    readonly foraging: Foraging;
    readonly tending: Tending;
  }) {
    this.#kit = parts.kit;
    this.#ops = parts.ops;
    this.#trips = parts.trips;
    this.#foraging = parts.foraging;
    this.#tending = parts.tending;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    const { unloadTime } = ctx.colony.projects.skills;
    this.#kit.work(i, STEP_UNLOAD, this.#kit.balance.work.unloadMs * unloadTime);
  }

  /** No way to the store chamber: it hands over where it stands. */
  blocked(i: number, _step: number, ctx: BrainContext): void {
    this.#unload(i, ctx);
  }

  face(): void {}

  finish(i: number, _step: number, ctx: BrainContext): void {
    this.#unload(i, ctx);
  }

  /** Hands the food over: only now does it count in the stores. */
  #unload(i: number, ctx: BrainContext): void {
    const agents = this.#kit.agents;
    const ops = this.#ops;
    const at = i * CARRY_STRIDE;
    const sugar = agents.carry[at + CARRY_SUGAR] ?? 0;
    const protein = agents.carry[at + CARRY_PROTEIN] ?? 0;
    const water = agents.carry[at + CARRY_WATER] ?? 0;
    ops.depositToStore('sugar', mg(sugar));
    ops.depositToStore('protein', mg(protein));
    ops.depositToStore('water', mg(water));
    depositRest(ops, agents, i);
    const brought = sugar + protein + water > 0;
    // A tender home with an aphid brought prey, not honeydew (M5-02h).
    const prey = agents.carryKind[i] === CARRY_APHID;
    agents.dropLoad(i);
    const tending = agents.task[i] === TASK_TEND;
    if (brought) {
      agents.ants[i]?.life.did(tending && !prey ? 'milkings' : 'loads', ctx.bioMs);
      this.#trips.record(
        tending ? 'tendAphids' : 'haul',
        Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)),
      );
    }
    if (tending) this.#tending.back(i, ctx);
    else this.#foraging.afterUnload(i, ctx);
  }
}
