import type { Corpses } from '../../colony/Corpses';
import { mg } from '../../core/units';
import { REGION_NEST, REGION_SURFACE } from '../../world/Region';
import {
  CARRY_CORPSE_CODE,
  CARRY_STRIDE,
  CARRY_WASTE,
  CARRY_WASTE_CODE,
  STEP_DUMP,
  STEP_PICK_WASTE,
  STEP_TO_MIDDEN,
  STEP_TO_WASTE,
  TASK_CLEAN,
  TASK_NEST,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { TripStats } from '../TripStats';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Cleaning the nest (M1-10): to where most of the waste lies (beside the food in the store
 * chamber, or in the waste chamber, M8-24), a load of it out to
 * the midden, and back for another while the nest needs cleaning and the share has room. In
 * rain, or with the midden marked to be avoided, the load goes back into the nest.
 *
 * The nest's dead go first (M2-03, ADR-0035): a cleaner walks to a body nobody is going for,
 * picks it up and carries it out the same way; its mass rides as waste, and joins the midden.
 * The ant's `item` holds the body's id on the way to it.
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

  /** To a body in the nest nobody is going for, or to where most of the waste lies. */
  goToWaste(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const body = this.#freeBody(ctx.colony.corpses);
    kit.agents.item[i] = body ? body.id : -1;
    if (body) kit.goTo(i, STEP_TO_WASTE, REGION_NEST, body.cell);
    else kit.goTo(i, STEP_TO_WASTE, REGION_NEST, kit.pick(this.#wasteFloor(ctx)));
  }

  /** The waste chambers' floor once more of it lies there than beside the food. */
  #wasteFloor({ colony }: BrainContext): readonly number[] {
    const { waste = [], store } = this.#kit.places;
    const { apartMg, looseMg } = colony.waste;
    return waste.length > 0 && apartMg > looseMg ? waste : store;
  }

  /** The first body in the nest no cleaner is on its way to. */
  #freeBody(corpses: Corpses) {
    const agents = this.#kit.agents;
    for (const body of corpses.items) {
      if (body.region !== REGION_NEST) continue;
      let taken = false;
      for (let j = 0; j < agents.count && !taken; j++) {
        taken = agents.task[j] === TASK_CLEAN && agents.item[j] === body.id;
      }
      if (!taken) return body;
    }
    return null;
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

  /**
   * Picks up the body it came for, or a load of waste, and takes it out; with nothing left,
   * it is done.
   */
  #pick(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    if (!this.wanted(i, ctx)) {
      kit.abort(i);
      return;
    }
    const body = agents.item[i] ?? -1;
    const loadMg = kit.balance.clean.loadMg * ctx.colony.projects.skills.cleanLoad;
    const taken = body >= 0 ? this.#ops.takeCorpse(body) : this.#ops.takeWaste(mg(loadMg));
    if (taken <= 0) {
      kit.abort(i);
      return;
    }
    agents.carryKind[i] = body >= 0 ? CARRY_CORPSE_CODE : CARRY_WASTE_CODE;
    agents.carry[i * CARRY_STRIDE + CARRY_WASTE] = taken;
    agents.item[i] = -1;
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
      agents.ants[i]?.life.did('cleanings', ctx.bioMs);
    }
    const job = kit.jobs.find('cleanNest', 0);
    if (
      job &&
      !this.#middenAvoided(ctx) &&
      this.#allocator.keeps(agents, i, 'clean', ctx.colony, ctx) &&
      kit.jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.goToWaste(i, ctx);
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
