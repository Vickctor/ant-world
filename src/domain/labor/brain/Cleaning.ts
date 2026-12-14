import { mg } from '../../core/units';
import { REGION_NEST, REGION_SURFACE } from '../../world/Region';
import {
  CARRY_STRIDE,
  CARRY_WASTE,
  CARRY_WASTE_CODE,
  STEP_DUMP,
  STEP_PICK_WASTE,
  STEP_TO_MIDDEN,
  STEP_TO_WASTE,
  TASK_NEST,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { TripStats } from '../TripStats';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Cleaning the nest (M1-10): to the store chamber, where the waste lies, a load of it out to
 * the midden, and back for another while the nest needs cleaning and the share has room. In
 * rain, or with the midden marked to be avoided, the load goes back into the nest.
 */
export class Cleaning implements Errand {
  readonly steps = [STEP_TO_WASTE, STEP_PICK_WASTE, STEP_TO_MIDDEN, STEP_DUMP] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #ops: WorldOps;
  readonly #trips: TripStats;

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly ops: WorldOps;
    readonly trips: TripStats;
  }) {
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#ops = parts.ops;
    this.#trips = parts.trips;
  }

  /** To the store chamber, where the nest's waste lies. */
  goToWaste(i: number): void {
    const kit = this.#kit;
    kit.goTo(i, STEP_TO_WASTE, REGION_NEST, kit.pick(kit.places.store));
  }

  /** Whether the nest still needs it and the midden is not to be avoided; not in rain. */
  wanted(i: number, ctx: BrainContext): boolean {
    if (ctx.sheltering) return false;
    const kit = this.#kit;
    return !this.#middenAvoided(ctx) && kit.jobs.byId(kit.agents.job[i] ?? -1) !== null;
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    if (step === STEP_TO_WASTE && !this.wanted(i, ctx)) {
      kit.abort(i);
      return 0;
    }
    // Rain, or the midden marked to be avoided: the waste goes back into the nest.
    if (step === STEP_TO_MIDDEN && (ctx.sheltering || this.#middenAvoided(ctx))) {
      kit.toStore(i);
      return 0;
    }
    return kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number): void {
    const { pickMs, dumpMs } = this.#kit.balance.clean;
    if (step === STEP_TO_WASTE) this.#kit.work(i, STEP_PICK_WASTE, pickMs);
    else this.#kit.work(i, STEP_DUMP, dumpMs);
  }

  /** No way to the midden: it drops the load where it stands; otherwise it gives up. */
  blocked(i: number, step: number, ctx: BrainContext): void {
    if (step === STEP_TO_MIDDEN) this.#dump(i, ctx);
    else this.#kit.abort(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    if (step === STEP_PICK_WASTE) this.#pick(i, ctx);
    else this.#dump(i, ctx);
  }

  /** Picks up a load of waste and takes it out; with none left, it is done. */
  #pick(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    if (!this.wanted(i, ctx)) {
      kit.abort(i);
      return;
    }
    const taken = this.#ops.takeWaste(mg(kit.balance.clean.loadMg));
    if (taken <= 0) {
      kit.abort(i);
      return;
    }
    agents.carryKind[i] = CARRY_WASTE_CODE;
    agents.carry[i * CARRY_STRIDE + CARRY_WASTE] = taken;
    kit.leavePlace(i);
    this.#toMidden(i);
  }

  #toMidden(i: number): void {
    const kit = this.#kit;
    const midden = kit.places.midden;
    if (!midden || midden.cells.length === 0) {
      kit.toStore(i);
      return;
    }
    kit.goTo(i, STEP_TO_MIDDEN, REGION_SURFACE, kit.pick(midden.cells));
  }

  /**
   * Drops the load on the midden; then back for another while the nest needs cleaning and
   * the share has room, or home.
   */
  #dump(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const at = i * CARRY_STRIDE;
    const load = agents.carry[at + CARRY_WASTE] ?? 0;
    this.#ops.dumpWaste(mg(load));
    agents.dropLoad(i);
    if (load > 0) {
      this.#trips.record('cleanNest', Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)));
    }
    const job = kit.jobs.find('cleanNest', 0);
    if (
      job &&
      !this.#middenAvoided(ctx) &&
      this.#allocator.keeps(agents, i, 'clean', ctx.colony, kit.jobs, ctx) &&
      kit.jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.goToWaste(i);
      return;
    }
    kit.leaveJob(i);
    agents.task[i] = TASK_NEST;
    kit.goHome(i);
  }

  #middenAvoided(ctx: BrainContext): boolean {
    const midden = this.#kit.places.midden;
    return (
      midden !== null &&
      midden !== undefined &&
      ctx.marks?.covers('avoid', midden.x, midden.z) === true
    );
  }
}
