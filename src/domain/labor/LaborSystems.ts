import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '../sim/timing';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import type { LaborModel } from './LaborModel';
import type { BrainContext } from './NpcBrain';

/**
 * The colony's ants, every NPC period (docs/ARCHITECTURE.md "Ütemező"): the labour model
 * walks them (live: `AgentLabor`). Does nothing without a colony or a garden.
 */
export class NpcSystem implements SimSystem {
  readonly id = 'npc';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #labor: LaborModel;
  readonly #ctx: BrainContext;

  constructor(labor: LaborModel, ctx: BrainContext) {
    this.#labor = labor;
    this.#ctx = ctx;
  }

  update(context: SystemContext): void {
    const { colony, food, aphids, shares, marks } = context.state;
    if (!colony || !food) return;
    const ctx = this.#ctx;
    ctx.colony = colony;
    ctx.food = food;
    ctx.aphids = aphids;
    ctx.shares = shares;
    ctx.marks = marks;
    ctx.events = context.events;
    ctx.tick = context.tick;
    ctx.simMs = context.simMs;
    ctx.dtMs = context.dtSim;
    ctx.bioMs = context.bioMs;
    this.#labor.step(ctx);
  }
}

/** Once a second the demand planner looks over the colony's jobs. */
export class LaborPlanSystem implements SimSystem {
  readonly id = 'labor';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #labor: ColonyLabor;
  readonly #planner: DemandPlanner;

  constructor(labor: ColonyLabor, planner: DemandPlanner) {
    this.#labor = labor;
    this.#planner = planner;
  }

  update(context: SystemContext): void {
    const { food, aphids, marks } = context.state;
    if (food) this.#planner.update(this.#labor.jobs, food, aphids, marks);
  }
}
