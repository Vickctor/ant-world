import type { WeatherKind } from '../../climate/Weather';
import type { LifeDeed } from '../../colony/AntLife';
import type { Colony } from '../../colony/Colony';
import { outsideShareOf } from '../../projects/upgradeEffects';
import type { SimState } from '../../sim/SimState';
import type { SimSystem, SystemContext } from '../../sim/SimSystem';
import { NPC_PERIOD_MS } from '../../sim/timing';
import type { AphidTending } from '../../world/AphidSystem';
import type { SurfaceFood } from '../../world/SurfaceFood';
import type { ColonyLabor } from '../ColonyLabor';
import type { CrewPlan } from '../CrewPlan';
import { hasDigWork } from '../digWork';
import { helpOf } from '../helpOf';
import type { LaborAllocator } from '../LaborAllocator';
import type { DirectiveView, Pacer } from '../LaborSystems';
import type { LaborWorld } from '../laborWorld';
import type { WeatherPace } from '../WeatherPace';
import type { WorkShares } from '../WorkShares';
import { AwayCrew } from './AwayCrew';
import type { AwayDiscovery } from './AwayDiscovery';
import type { AwayExploring } from './AwayExploring';
import type { AwayNursing } from './AwayNursing';
import type { AwayRoster } from './AwayRoster';
import type { AwayStep } from './AwayStep';
import type { AwayWork } from './AwayWork';
import { layTrails } from './awayTrails';
import { DeedTally } from './DeedTally';

export interface ThroughputParts {
  readonly labor: ColonyLabor;
  readonly allocator: LaborAllocator;
  readonly roster: AwayRoster;
  readonly work: AwayWork;
  readonly nursing: AwayNursing;
  readonly discovery: AwayDiscovery;
  /** The scouts come to know the 20 m forest (M7-02c2b); none without it. */
  readonly exploring?: AwayExploring | null;
  /** Weather that keeps the ants in (M1-09). */
  readonly shelter: readonly WeatherKind[];
  /** How fast the hungry or thirsty ants walk (M2-03). */
  readonly pacer: Pacer | null;
  /**
   * The snow and the cold slow the trips outside, the cold the work in the nest, and too cold
   * air keeps everyone in (M4-01b, M4-02); none where not given.
   */
  readonly weather?: WeatherPace | null;
  /** Share of their time the outside workers spend outside the nest: it wears them (M2-03). */
  readonly outsideTimeShare: number;
  /** How fast the ants walk that lay a trail (mm/s, MS-06). */
  readonly layingMmPerS: number;
  /** The directives as a decision note's shift moves them (M2-06b); the player's without it. */
  readonly directives?: DirectiveView | null;
}

/**
 * The time-away labour (docs/ARCHITECTURE.md "Munka: élőben és távollétben", ADR-0033,
 * ADR-0037): it stands in for the walking ants during a catch-up step. The shared allocator
 * says how many go out (fewer at night, none in rain or the midday rest) and how many nurse;
 * the roster puts the outside workers on the jobs as the player's shares and marks allow;
 * the scouts find food and aphids; the works bring in what workers × load ÷ trip time gives;
 * the nurses' count sets the brood's care. Everything acts through the same `WorldOps`, posts
 * the same jobs and tells the same events as live play.
 *
 * The ants' own stories follow (M2-03): the deeds go to the ants of each work in turn, and
 * the time outside wears the ones that went out. A very old ant of kid mode leaves at once.
 */
export class ThroughputLabor implements SimSystem, AphidTending {
  readonly id = 'npc';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: ThroughputParts;
  readonly #crew = new AwayCrew();
  readonly #deeds = new DeedTally();
  readonly #group = { first: 0, count: 0, fromYoungest: false };
  #step: AwayStep | null = null;
  /** What the crew plan reads, filled in place each step. */
  #world: { -readonly [K in keyof LaborWorld]: LaborWorld[K] } | null = null;

  constructor(parts: ThroughputParts) {
    this.#parts = parts;
  }

  /** Starts a catch-up afresh: nothing found, carried or owed yet. */
  begin(): void {
    const { discovery, work, nursing } = this.#parts;
    discovery.reset();
    this.#parts.exploring?.reset();
    work.reset();
    nursing.reset();
    this.#deeds.reset();
  }

  /** The workers in the allocator's order, as the last step ranked them (the reseater's). */
  get crew(): AwayCrew {
    return this.#crew;
  }

  /** Who worked where in the last step (the reseater puts the ants there). */
  get roster(): AwayRoster {
    return this.#parts.roster;
  }

  /** How many stand tending plant `plant`'s aphids (`AphidSystem`, while catching up). */
  tendersAt(plant: number): number {
    return this.#parts.work.tenders[plant] ?? 0;
  }

  update(context: SystemContext): void {
    const state = context.state;
    const { colony, food, aphids, marks } = state;
    if (!colony || !food) return;
    const { allocator, roster, pacer } = this.#parts;
    const directives = this.#parts.directives ?? null;
    const shares = directives ? directives.shares(state) : state.shares;
    const step = this.#fill(colony, food, context);
    step.aphids = aphids;
    step.marks = marks;
    step.trails = state.trails;
    step.season = state.season?.seasonAt(state.clock.worldMs) ?? null;
    const sheltering = this.#sheltering(state);
    const pace = pacer ? pacer.paceOf(colony) : 1;
    const weather = this.#parts.weather ?? null;
    step.pace = weather ? pace * weather.indoor(state) : pace;
    step.outdoorPace = weather ? pace * weather.outdoor(state) : pace;
    if (!sheltering) {
      this.#farewells(step);
      layTrails(step, this.#parts.layingMmPerS);
    }
    const crew = this.#crew;
    crew.rank(colony);
    const plan = this.#plan(state, colony, shares, sheltering);
    const cap = crew.count === 0 ? 0 : Math.min(plan.outside, crew.count);
    // The scouts' news first: what they find is worked on for the rest of the step.
    const { discovery, work } = this.#parts;
    work.begin();
    roster.plan(step, cap, plan);
    discovery.search(step, roster.counts, step.dtMs);
    this.#parts.exploring?.explore(
      state.sight?.far ?? null,
      roster.counts.scouts,
      step.dtMs,
      colony,
    );
    for (let k = 0; k < discovery.foundCount; k++) work.firstLoad(step, discovery.foundId(k));
    if (discovery.foundCount > 0) {
      discovery.announce(step);
      roster.plan(step, cap, plan);
    }
    work.work(step, roster, discovery);
    // The split's nurses, as many as stay in (M2-07f).
    const available = Math.min(plan.nurses, Math.max(0, crew.count - cap));
    const wanted = allocator.nursesWanted(colony);
    // The young rescued (MS-07b): every worker left in the nest carries them.
    const rescuers = state.temporary?.rescue ? Math.max(0, crew.count - cap) : 0;
    const feedings = this.#parts.nursing.nurse(colony, available, wanted, step.dtMs, rescuers);
    this.#tell(step, Math.min(wanted, available), feedings);
  }

  /**
   * Whether nobody goes out: rain (M1-09), the midday rest (M1-12), a decision note's answer
   * (M2-06b), or air too cold (M4-02).
   */
  #sheltering(state: SimState): boolean {
    const { weather, day } = state;
    return (
      (weather !== null && this.#parts.shelter.includes(weather.kind)) ||
      (day?.middayRest ?? false) ||
      (this.#parts.directives?.stayIn(state) ?? false) ||
      (this.#parts.weather?.tooColdOut(state) ?? false)
    );
  }

  /**
   * How many of the workers do what (M2-07f): the split, fewer out at night (M1-12), none in
   * rain; the reserve out on a note's rally (M2-06b) or while a meter is urgent.
   */
  #plan(state: SimState, colony: Colony, shares: WorkShares | null, sheltering: boolean): CrewPlan {
    if (!state.food) throw new Error('the away labour plans only with a garden');
    if (this.#world === null) this.#world = { food: state.food, aphids: null };
    const world = this.#world;
    world.food = state.food;
    world.shares = shares;
    world.sheltering = sheltering;
    world.outsideShare = outsideShareOf(colony.projects, state.day?.outsideShare ?? 1);
    world.rally = this.#parts.directives?.rally(state) ?? false;
    world.help = helpOf(state.chronicle.gauges);
    world.digging = hasDigWork(state);
    // The player's squads do no work of the colony's (MS-05b), here as live.
    world.squads = state.squads;
    return this.#parts.allocator.crewPlan(colony, world);
  }

  /** The step's world, in the one object the parts share. */
  #fill(colony: Colony, food: SurfaceFood, context: SystemContext): AwayStep {
    const labor = this.#parts.labor;
    if (this.#step === null) {
      this.#step = {
        colony,
        food,
        aphids: null,
        marks: null,
        trails: null,
        jobs: labor.jobs,
        events: context.events,
        dtMs: 0,
        bioMs: 0,
        dtBio: 0,
        pace: 1,
        outdoorPace: 1,
        season: null,
      };
    }
    const step = this.#step;
    step.colony = colony;
    step.food = food;
    step.jobs = labor.jobs;
    step.events = context.events;
    step.dtMs = context.dtSim;
    step.bioMs = context.bioMs;
    step.dtBio = context.dtBio;
    return step;
  }

  /** Kid mode's very old ants leave (M2-03): the weather lets them out, so they go. */
  #farewells(step: AwayStep): void {
    const { colony } = step;
    const ants = colony.population.agents;
    for (let i = ants.length - 1; i >= 0; i--) {
      const ant = ants[i];
      if (ant?.leaving) colony.lose(ant, 'farewell', step.bioMs, 0, step.events);
    }
  }

  /**
   * The life stories (M2-03): the deeds to the ants of each work, the oldest out first as the
   * roster sent them, the youngest nursing; the time outside to those that went out.
   */
  #tell(step: AwayStep, nurses: number, feedings: number): void {
    const counts = this.#parts.roster.counts;
    const done = this.#parts.work.done;
    const haulers = Math.round(counts.of('haul'));
    const tenders = Math.round(counts.of('tendAphids'));
    const cleaners = Math.round(counts.of('cleanNest'));
    const diggers = Math.round(counts.of('dig'));
    this.#deed('loads', done.loads, 0, haulers, false, step.bioMs);
    this.#deed('milkings', done.milkings, haulers, tenders, false, step.bioMs);
    this.#deed('cleanings', done.cleanings, haulers + tenders, cleaners, false, step.bioMs);
    const dug = haulers + tenders + cleaners;
    this.#deed('pellets', done.pellets, dug, diggers, false, step.bioMs);
    this.#deed('feedings', feedings, 0, Math.round(nurses), true, step.bioMs);
    const crew = this.#crew;
    const out = Math.min(crew.count, Math.round(counts.outside));
    const wear = step.dtBio * this.#parts.outsideTimeShare;
    if (!(wear > 0)) return;
    for (let r = 0; r < out; r++) crew.at(r)?.life.outside(wear, step.bioMs);
  }

  #deed(
    deed: LifeDeed,
    amount: number,
    first: number,
    count: number,
    fromYoungest: boolean,
    bioMs: number,
  ): void {
    const group = this.#group;
    group.first = first;
    group.count = Math.min(count, Math.max(0, this.#crew.count - first));
    group.fromYoungest = fromYoungest;
    this.#deeds.add(deed, amount, group, this.#crew, bioMs);
  }
}
