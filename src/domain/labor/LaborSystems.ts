import type { WeatherKind } from '../climate/Weather';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '../sim/timing';
import type { BrainContext } from './brain/BrainContext';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import type { LaborModel } from './LaborModel';

/**
 * The colony's ants, every NPC period (docs/ARCHITECTURE.md "Ütemező"): the labour model
 * walks them (live: `AgentLabor`). Does nothing without a colony or a garden.
 */
export class NpcSystem implements SimSystem {
  readonly id = 'npc';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #labor: LaborModel;
  readonly #ctx: BrainContext;
  /** Weather that keeps the ants in (M1-09). */
  readonly #shelter: readonly WeatherKind[];

  constructor(labor: LaborModel, ctx: BrainContext, shelter: readonly WeatherKind[] = []) {
    this.#labor = labor;
    this.#ctx = ctx;
    this.#shelter = shelter;
  }

  update(context: SystemContext): void {
    const { colony, food, aphids, shares, marks, weather, day } = context.state;
    if (!colony || !food) return;
    const ctx = this.#ctx;
    ctx.colony = colony;
    ctx.food = food;
    ctx.aphids = aphids;
    ctx.shares = shares;
    ctx.marks = marks;
    // Rain keeps the ants in (M1-09); so does the midday rest in drought or heat, and at night
    // fewer go out, while the ants follow the time of day (M1-12).
    ctx.sheltering =
      (weather !== null && this.#shelter.includes(weather.kind)) || (day?.middayRest ?? false);
    ctx.outsideShare = day?.outsideShare ?? 1;
    ctx.resting = day?.resting ?? false;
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
    const { food, aphids, marks, colony } = context.state;
    if (food) this.#planner.update(this.#labor.jobs, food, aphids, marks, colony?.waste ?? null);
  }
}
