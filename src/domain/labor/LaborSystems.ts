import type { Colony } from '../colony/Colony';
import type { DigPlan } from '../nest/DigPlan';
import { gatherFactor, outsideShareOf } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '../sim/timing';
import type { BrainContext } from './brain/BrainContext';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import { hasDigWork } from './digWork';
import { helpOf } from './helpOf';
import type { LaborModel } from './LaborModel';
import type { Shelter } from './Shelter';
import type { WeatherPace } from './WeatherPace';
import type { WorkShares } from './WorkShares';

/** How fast the colony's ants walk now, 0 … 1 (M2-03: hunger and thirst slow them). */
export interface Pacer {
  paceOf(colony: Colony): number;
}

/**
 * The player's directives as the colony works to them now (M2-06b): a decision note's shift
 * may move the split, send the reserve out or keep everyone in for a while.
 */
export interface DirectiveView {
  shares(state: SimState): WorkShares | null;
  rally(state: SimState): boolean;
  stayIn(state: SimState): boolean;
}

/**
 * The colony's ants, every NPC period (docs/ARCHITECTURE.md "Ütemező"): the labour model
 * walks them (live: `AgentLabor`). Does nothing without a colony or a garden.
 */
export class NpcSystem implements SimSystem {
  readonly id = 'npc';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #labor: LaborModel;
  readonly #ctx: BrainContext;
  /** What keeps the ants in (M1-09). */
  readonly #shelter: Shelter | null;
  readonly #pacer: Pacer | null;
  readonly #directives: DirectiveView | null;
  readonly #weather: WeatherPace | null;

  constructor(
    labor: LaborModel,
    ctx: BrainContext,
    shelter: Shelter | null = null,
    pacer: Pacer | null = null,
    directives: DirectiveView | null = null,
    weather: WeatherPace | null = null,
  ) {
    this.#labor = labor;
    this.#weather = weather;
    this.#ctx = ctx;
    this.#shelter = shelter;
    this.#pacer = pacer;
    this.#directives = directives;
  }

  update(context: SystemContext): void {
    const state = context.state;
    const { colony, food, aphids, shares, marks, day } = state;
    if (!colony || !food) return;
    const ctx = this.#ctx;
    const directives = this.#directives;
    ctx.colony = colony;
    ctx.food = food;
    ctx.aphids = aphids;
    ctx.shares = directives ? directives.shares(state) : shares;
    ctx.marks = marks;
    // Rain keeps the ants in (M1-09); so does the midday rest in drought or heat, and at night
    // fewer go out, while the ants follow the time of day (M1-12); and a note's answer (M2-06b).
    ctx.sheltering = this.#shelter?.keepsIn(state) ?? false;
    ctx.dryWays = dryWaysOpen(state, this.#shelter);
    ctx.squads = state.squads;
    ctx.trails = state.trails;
    ctx.prey = state.prey;
    if (state.squads) state.squads.sheltering = ctx.sheltering;
    ctx.rally = directives?.rally(state) ?? false;
    // Without a marked place to dig the diggers rest in the nest (M3-01).
    ctx.digging = hasDigWork(state);
    // The young carried down to safety (MS-07b): the nest's workers carry them first.
    ctx.rescuing = state.temporary?.rescue != null;
    // The alarm scent hurries a squad and those the alarm calls home (M5-04).
    ctx.alarmed = state.clock.worldMs < (state.temporary?.alarmUntil ?? 0);
    ctx.hurry = gatherFactor(colony.projects);
    // An urgent meter sends the reserve out for its work (M2-07f).
    ctx.help = helpOf(state.chronicle.gauges);
    ctx.outsideShare = outsideShareOf(colony.projects, day?.outsideShare ?? 1);
    ctx.resting = day?.resting ?? false;
    // Hunger and thirst slow them (M2-03); the snow and the cold outside, the cold in the nest
    // (M4-01b, M4-02).
    const pace = this.#pacer ? this.#pacer.paceOf(colony) : 1;
    const weather = this.#weather;
    ctx.pace = weather ? pace * weather.indoor(state) : pace;
    ctx.outdoorPace = weather ? pace * weather.outdoor(state) : pace;
    ctx.events = context.events;
    ctx.tick = context.tick;
    ctx.simMs = context.simMs;
    ctx.dtMs = context.dtSim;
    ctx.bioMs = context.bioMs;
    ctx.dtBio = context.dtBio;
    ctx.season = state.season?.seasonAt(state.clock.worldMs) ?? null;
    this.#labor.step(ctx);
  }
}

/** Whether only the rain keeps the ants in, and a covered trail leads out under it (M8-02). */
export function dryWaysOpen(state: SimState, shelter: Shelter | null): boolean {
  return (state.trails?.anyCovered ?? false) && (shelter?.onlyRain(state) ?? false);
}

/** What the builders have to do now (M8-02): places for as many as may build. */
export interface BuildWork {
  slots(): number;
}

/** What follows the dug chambers into the places the ants go (M3-02, `ZoneGrowth`). */
export interface PlaceGrowth {
  update(): void;
}

/**
 * Once a second the demand planner looks over the colony's jobs. The marked places dug out
 * are taken off first, so the next one is dug (M3-01).
 */
export class LaborPlanSystem implements SimSystem {
  readonly id = 'labor';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #labor: ColonyLabor;
  readonly #planner: DemandPlanner;
  readonly #dig: DigPlan | null;
  readonly #growth: PlaceGrowth | null;
  readonly #build: BuildWork | null;

  constructor(
    labor: ColonyLabor,
    planner: DemandPlanner,
    dig: DigPlan | null = null,
    growth: PlaceGrowth | null = null,
    build: BuildWork | null = null,
  ) {
    this.#build = build;
    this.#labor = labor;
    this.#planner = planner;
    this.#dig = dig;
    this.#growth = growth;
  }

  update(context: SystemContext): void {
    const { food, aphids, marks, colony, squads, shares } = context.state;
    // What lies in the nest to carry out: its waste and its dead (M2-03).
    const { season, clock } = context.state;
    if (colony) this.#planner.lookAt(colony, shares, season?.seasonAt(clock.worldMs) ?? null);
    const dig = this.#dig;
    dig?.retireDone(context.events);
    this.#growth?.update();
    const front = dig ? dig.frontCount : 0;
    if (food) {
      const litterMg = colony?.litterMg ?? 0;
      this.#planner.update(this.#labor.jobs, food, aphids, marks, litterMg, front, squads);
      this.#planner.planBuilding(this.#labor.jobs, this.#build?.slots() ?? 0);
    }
  }
}
