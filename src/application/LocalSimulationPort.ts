import type { AntActivities } from '@domain/agents/AntActivity';
import type { MoistureRules } from '@domain/climate/MoistureRules';
import type { WeatherKind } from '@domain/climate/Weather';
import type { WeatherChain } from '@domain/climate/WeatherChain';
import {
  BROOD_STAGES,
  type BroodStage,
  STAGE_EGG,
  STAGE_LARVA,
  STAGE_PUPA,
} from '@domain/colony/Brood';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import { TASK_CLEAN, TASK_HAUL, TASK_SCOUT, TASK_TEND } from '@domain/labor/AntAgents';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { JOB_KINDS, type JobKind } from '@domain/labor/WorkKind';
import type { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { emptyLayingFactors, type QueenLaying } from '@domain/rules/QueenLaying';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  AntDetail,
  AphidsInfo,
  BroodInfo,
  ColonyInfo,
  DayInfo,
  DirectivesInfo,
  FoodInfo,
  LaborInfo,
  MarksInfo,
  MoistureInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
  TimeInfo,
  TripInfo,
  WeatherInfo,
} from './SimulationPort';
import type { SnapshotBuffer } from './SnapshotBuffer';

/** What the port answers from besides the simulation; the measurement scene has fewer. */
export interface LocalPortParts {
  readonly snapshots?: SnapshotBuffer | null;
  /** What moves the ants, to say what each one is doing. */
  readonly activities?: AntActivities | null;
  /** Works out the colony's meters. */
  readonly needs?: NeedsEvaluator | null;
  /** The colony's work (M1-06). */
  readonly labor?: ColonyLabor | null;
  /** Where the aphids sit on each garden plant (M1-07), by the plant's index. */
  readonly aphidSeats?: readonly Float32Array[];
  /** The weather's chain, for the forecast, and how many hours it looks ahead (M1-09). */
  readonly weather?: { readonly chain: WeatherChain; readonly forecastHours: number } | null;
  /** The moisture's rules, for the chambers' soil and the fields' layout (M1-09). */
  readonly moisture?: {
    readonly rules: MoistureRules;
    readonly surfaceCellMm: number;
    readonly nestCellVoxels: number;
  } | null;
  /** The young's rules (M2-01), for the laying and the larvae's food; and the colony's limit. */
  readonly brood?: {
    readonly laying: QueenLaying;
    readonly development: BroodDevelopment;
    readonly maxAnts: number;
    /** The brood chambers (M2-02): their zone and depth below the ground (mm). */
    readonly chambers?: readonly { readonly zone: number; readonly depthMm: number }[];
  } | null;
}

/** A plant the port knows no seats of. */
const NO_SEATS = new Float32Array(0);

/** Runs the simulation on the main thread (enough for ~300 ants; ADR-0001). */
export class LocalSimulationPort implements SimulationPort, SimulationDriver, SaveSource {
  readonly snapshots: SnapshotBuffer | null;
  readonly #simulation: Simulation;
  readonly #events: EventBus;
  readonly #activities: AntActivities | null;
  readonly #needs: NeedsEvaluator | null;
  readonly #labor: ColonyLabor | null;
  readonly #aphidSeats: readonly Float32Array[];
  readonly #weather: LocalPortParts['weather'];
  readonly #broodParts: LocalPortParts['brood'];
  /** The cohorts as last given out, while the brood's version stays. */
  #broodCohorts: {
    version: number;
    cohorts: { stage: BroodStage; count: number; progress: number; zone: number }[];
  } | null = null;
  readonly #moistureParts: LocalPortParts['moisture'];
  #forecast: WeatherKind[] = [];
  #moisture: MoistureInfo | null = null;
  /** The last food answer, kept while the garden's version stays the same. */
  #food: FoodInfo | null = null;
  /** The last directives and marks answers, kept while their versions stay the same. */
  #directives: DirectivesInfo | null = null;
  #marks: MarksInfo | null = null;

  constructor(simulation: Simulation, events: EventBus, parts: LocalPortParts = {}) {
    this.#simulation = simulation;
    this.#events = events;
    this.snapshots = parts.snapshots ?? null;
    this.#activities = parts.activities ?? null;
    this.#needs = parts.needs ?? null;
    this.#labor = parts.labor ?? null;
    this.#aphidSeats = parts.aphidSeats ?? [];
    this.#weather = parts.weather ?? null;
    this.#moistureParts = parts.moisture ?? null;
    this.#broodParts = parts.brood ?? null;
  }

  get stepMs(): number {
    return this.#simulation.stepMs;
  }

  get tick(): number {
    return this.#simulation.clock.tick;
  }

  save(pendingMs = 0): SaveGame {
    return this.#simulation.save(pendingMs);
  }

  stateHash(): number {
    return this.#simulation.stateHash();
  }

  send(command: Command): void {
    this.#simulation.enqueue(command);
  }

  query<Q extends Query>(query: Q): QueryResult<Q> {
    return this.#answer(query) as QueryResult<Q>;
  }

  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe {
    return this.#events.on(type, handler);
  }

  step(wallMs: EpochMs): void {
    this.#simulation.step(wallMs);
    this.snapshots?.advanceClock(this.#simulation.clock.simMs);
  }

  flushEvents(): void {
    this.#events.flush();
  }

  #answer(query: Query): QueryResults[Query['type']] {
    switch (query.type) {
      case 'Time':
        return this.#timeInfo();
      case 'StateHash':
        return this.#simulation.stateHash();
      case 'Colony':
        return this.#colonyInfo();
      case 'Ant':
        return this.#antDetail(query.id);
      case 'Needs': {
        const colony = this.#simulation.colony;
        return colony && this.#needs ? this.#needs.evaluate(colony, this.#broodMoisture()) : null;
      }
      case 'Food':
        return this.#foodInfo();
      case 'Aphids':
        return this.#aphidsInfo();
      case 'Labor':
        return this.#laborInfo();
      case 'Directives':
        return this.#directivesInfo();
      case 'Marks':
        return this.#marksInfo();
      case 'Weather':
        return this.#weatherInfo();
      case 'Day':
        return this.#dayInfo();
      case 'Brood':
        return this.#broodInfo();
      case 'Moisture':
        return this.#moistureInfo();
      case 'Waste': {
        const waste = this.#simulation.colony?.waste;
        return waste
          ? { version: waste.version, nestMg: waste.nestMg, middenMg: waste.middenMg }
          : null;
      }
    }
  }

  /** The soil moisture the young feel (M2-02: their chambers'), or null without a garden. */
  #broodMoisture(): number | null {
    const moisture = this.#simulation.moisture;
    const parts = this.#moistureParts;
    const colony = this.#simulation.colony;
    if (!moisture || !parts) return null;
    return colony
      ? parts.rules.nursery(moisture, colony.brood, colony.queen?.chamber ?? 0)
      : parts.rules.chamber(moisture, 'brood');
  }

  #weatherInfo(): WeatherInfo | null {
    const weather = this.#simulation.weather;
    const parts = this.#weather;
    if (!weather || !parts || weather.slot === null) return null;
    if (this.#forecast.length !== parts.forecastHours) {
      this.#forecast = new Array<WeatherKind>(parts.forecastHours).fill('clear');
    }
    parts.chain.forecast(weather, this.#forecast);
    const slotMs = parts.chain.slotMs;
    return {
      kind: weather.kind,
      since: weather.since,
      worldMs: this.#simulation.clock.worldMs,
      forced: weather.forced,
      forecast: [...this.#forecast],
      slotStart: weather.slot * slotMs,
      slotMs,
      sheltering: parts.chain.shelters(weather.kind),
    };
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #broodInfo(): BroodInfo | null {
    const colony = this.#simulation.colony;
    if (!colony) return null;
    const { brood } = colony;
    const parts = this.#broodParts;
    let known = this.#broodCohorts;
    if (known?.version !== brood.version) {
      const cohorts: { stage: BroodStage; count: number; progress: number; zone: number }[] = [];
      for (let k = 0; k < brood.size; k++) {
        cohorts.push({
          stage: BROOD_STAGES[brood.stageAt(k)] ?? 'egg',
          count: brood.countAt(k),
          progress: brood.progressAt(k),
          zone: brood.zoneAt(k),
        });
      }
      known = { version: brood.version, cohorts };
      this.#broodCohorts = known;
    } else {
      // The same cohorts, a little further on.
      const cohorts = known.cohorts;
      for (let k = 0; k < cohorts.length; k++) {
        const cohort = cohorts[k];
        if (cohort) cohort.progress = brood.progressAt(k);
      }
    }
    return {
      version: brood.version,
      eggs: brood.count(STAGE_EGG),
      larvae: brood.count(STAGE_LARVA),
      pupae: brood.count(STAGE_PUPA),
      cohorts: known.cohorts,
      laying: { ...(parts?.laying.last ?? emptyLayingFactors()) },
      warmth: parts?.development.report.warmth ?? 1,
      fed: parts?.development.report.fed ?? 1,
      ants: colony.population.size,
      maxAnts: parts?.maxAnts ?? colony.population.size,
      nurses: brood.nurses,
      nursesWanted: brood.nursesWanted,
      care: brood.care,
      sites: {
        egg: brood.siteOf(STAGE_EGG),
        larva: brood.siteOf(STAGE_LARVA),
        pupa: brood.siteOf(STAGE_PUPA),
      },
      chambers: (parts?.chambers ?? []).map(({ zone, depthMm }) => ({
        zone,
        depthMm,
        moisture: this.#zoneMoisture(zone),
      })),
    };
  }

  /** A zone's soil moisture, or null without a garden. */
  #zoneMoisture(zone: number): number | null {
    const moisture = this.#simulation.moisture;
    const parts = this.#moistureParts;
    return moisture && parts ? parts.rules.zone(moisture, zone) : null;
  }

  #dayInfo(): DayInfo | null {
    const day = this.#simulation.day;
    if (!day) return null;
    return {
      minuteOfDay: day.minuteOfDay,
      phase: day.phase,
      sunElevationDeg: day.sunElevationDeg,
      sunAzimuthDeg: day.sunAzimuthDeg,
      nightness: day.nightness,
      sunriseMin: day.sunriseMin,
      sunsetMin: day.sunsetMin,
      dew: day.dew,
      follow: day.follow,
      overrideMin: day.overrideMin,
      outsideShare: day.outsideShare,
      middayRest: day.middayRest,
    };
  }

  #moistureInfo(): MoistureInfo | null {
    const moisture = this.#simulation.moisture;
    const parts = this.#moistureParts;
    if (!moisture || !parts) return null;
    if (this.#moisture?.version !== moisture.version) {
      this.#moisture = {
        version: moisture.version,
        surface: Float32Array.from(moisture.surface.values),
        surfaceCols: moisture.surface.cols,
        surfaceRows: moisture.surface.rows,
        surfaceCellMm: parts.surfaceCellMm,
        nest: Float32Array.from(moisture.nest.values),
        nestCols: moisture.nest.cols,
        nestRows: moisture.nest.rows,
        nestCellVoxels: parts.nestCellVoxels,
        brood: this.#broodMoisture() ?? parts.rules.chamber(moisture, 'brood'),
        store: parts.rules.chamber(moisture, 'store'),
      };
    }
    return this.#moisture;
  }

  #directivesInfo(): DirectivesInfo | null {
    const shares = this.#simulation.shares;
    if (!shares) return null;
    if (this.#directives?.version !== shares.version) {
      this.#directives = { version: shares.version, shares: shares.data() };
    }
    return this.#directives;
  }

  #marksInfo(): MarksInfo | null {
    const marks = this.#simulation.marks;
    if (!marks) return null;
    if (this.#marks?.version !== marks.version) {
      this.#marks = {
        version: marks.version,
        marks: marks.marks.map((mark) => ({ ...mark })),
      };
    }
    return this.#marks;
  }

  #laborInfo(): LaborInfo | null {
    const labor = this.#labor;
    if (!labor) return null;
    const { agents, jobs, trips } = labor;
    let carrying = 0;
    for (let i = 0; i < agents.count; i++) {
      if (agents.carriedMg(i) > 0) carrying++;
    }
    const food = this.#simulation.food;
    const tripInfo = {} as Record<JobKind, TripInfo>;
    for (const kind of JOB_KINDS) {
      tripInfo[kind] = { count: trips.trips(kind), meanMs: trips.meanTripMs(kind) };
    }
    return {
      scouts: agents.countTask(TASK_SCOUT),
      haulers: agents.countTask(TASK_HAUL),
      tenders: agents.countTask(TASK_TEND),
      cleaners: agents.countTask(TASK_CLEAN),
      carrying,
      jobs: jobs.jobs.map((job) => ({
        id: job.id,
        kind: job.kind,
        food:
          job.kind === 'haul'
            ? (food?.byId(job.target)?.kind ?? null)
            : job.kind === 'tendAphids'
              ? 'honeydew'
              : null,
        slots: job.slots,
        taken: job.taken,
      })),
      trips: tripInfo,
    };
  }

  #aphidsInfo(): AphidsInfo | null {
    const aphids = this.#simulation.aphids;
    if (!aphids) return null;
    return {
      version: aphids.version,
      colonies: aphids.colonies.map((colony) => ({
        plant: colony.plant,
        count: colony.shown,
        honeydewMg: colony.honeydewMg,
        known: colony.known,
        seats: this.#aphidSeats[colony.plant] ?? NO_SEATS,
      })),
    };
  }

  #antDetail(id: number): AntDetail | null {
    const ant = this.#simulation.colony?.population.byId(id);
    if (!ant) return null;
    return {
      id: ant.id,
      caste: ant.caste,
      name: ant.name,
      bornAt: ant.bornAt,
      activity: this.#activities?.activityOf(id) ?? null,
    };
  }

  #foodInfo(): FoodInfo | null {
    const food = this.#simulation.food;
    if (!food) return null;
    if (this.#food?.version !== food.version) {
      this.#food = {
        version: food.version,
        items: food.items.map((item) => ({
          id: item.id,
          kind: item.kind,
          scale: item.scale,
          x: item.x,
          z: item.z,
          yaw: item.yaw,
          spoiled: item.spoiled,
          left: item.leftShare,
        })),
      };
    }
    return this.#food;
  }

  #colonyInfo(): ColonyInfo | null {
    const colony = this.#simulation.colony;
    if (!colony) return null;
    return {
      ants: colony.population.agents.map(({ id, caste, name, bornAt }) => ({
        id,
        caste,
        name,
        bornAt,
      })),
    };
  }

  #timeInfo(): TimeInfo {
    const { clock, time } = this.#simulation;
    return {
      tick: clock.tick,
      simMs: clock.simMs,
      bioMs: clock.bioMs,
      wallMs: clock.wallMs,
      worldMs: clock.worldMs,
      phase: time.phase,
      bioScale: time.bioScale,
      bioScaleOverride: time.bioScaleOverride,
      worldScale: time.worldScale,
      worldScaleOverride: time.worldScaleOverride,
      offline: time.offline,
    };
  }
}
