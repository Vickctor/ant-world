import { JOURNAL_BALANCE } from '@content/balance/journal';
import type { AntActivities } from '@domain/agents/AntActivity';
import type { MoistureRules } from '@domain/climate/MoistureRules';
import { WEATHER_KINDS, type Weather, type WeatherKind } from '@domain/climate/Weather';
import type { WeatherChain } from '@domain/climate/WeatherChain';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { helpOf } from '@domain/labor/helpOf';
import type { SavedShift } from '@domain/notes/TemporaryDirectives';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import { BroodAnswers, type BroodParts } from './queries/BroodAnswers';
import { ChronicleAnswers } from './queries/chronicleAnswers';
import { antDetail, colonyInfo, type LossesParts, lossesInfo } from './queries/colonyAnswers';
import { GaugeAnswers } from './queries/gaugeAnswers';
import { colonyLife, StampAnswers } from './queries/journalAnswers';
import { aphidsInfo, laborInfo } from './queries/laborAnswers';
import { ObservationAnswers, type ObservationDay } from './queries/observationAnswers';
import { FavouriteAnswers, queenInfo } from './queries/queenAnswers';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  DayInfo,
  DirectivesInfo,
  FoodInfo,
  MarksInfo,
  MoistureInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
  TimeInfo,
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
  readonly brood?: BroodParts | null;
  /** The ants' pace and the colony's patience with hunger and thirst (M2-03). */
  readonly losses?: LossesParts | null;
  /** The garden day of a garden time, for the journal's observations (M2-07b); else UTC days. */
  readonly observationDay?: ObservationDay | null;
}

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
  readonly #brood: BroodAnswers;
  readonly #stamps = new StampAnswers();
  readonly #observations: ObservationAnswers;
  readonly #chronicle = new ChronicleAnswers();
  readonly #gauges = new GaugeAnswers();
  readonly #favourites = new FavouriteAnswers(JOURNAL_BALANCE.favourites);
  readonly #losses: LossesParts | null;
  readonly #moistureParts: LocalPortParts['moisture'];
  #forecast: WeatherKind[] = [];
  #moisture: MoistureInfo | null = null;
  /** The last food answer, kept while the garden's version stays the same. */
  #food: FoodInfo | null = null;
  /** The last directives and marks answers, kept while their versions stay the same. */
  #directives: DirectivesInfo | null = null;
  /** The shift `#directives` was made with (M2-06b). */
  #directivesShift: SavedShift | null = null;
  #marks: MarksInfo | null = null;
  /** Told of every command sent (M2-04: the save that follows the player's commands). */
  readonly #sent = new Set<() => void>();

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
    this.#brood = new BroodAnswers(parts.brood ?? null);
    this.#losses = parts.losses ?? null;
    this.#observations = new ObservationAnswers(
      parts.observationDay ?? ((worldMs) => Math.floor(worldMs / 86_400_000)),
    );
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
    for (const listener of this.#sent) listener();
  }

  /** Calls `listener` after every command sent; returns how to stop. */
  onSend(listener: () => void): Unsubscribe {
    this.#sent.add(listener);
    return () => {
      this.#sent.delete(listener);
    };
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
    const sim = this.#simulation;
    switch (query.type) {
      case 'Time':
        return this.#timeInfo();
      case 'StateHash':
        return sim.stateHash();
      case 'Game':
        return { ...sim.config };
      case 'Food':
        return this.#foodInfo();
      case 'Aphids':
        return sim.aphids ? aphidsInfo(sim.aphids, this.#aphidSeats) : null;
      case 'Labor':
        return this.#labor ? laborInfo(this.#labor, sim.food) : null;
      case 'Directives':
        return this.#directivesInfo();
      case 'Marks':
        return this.#marksInfo();
      case 'Weather':
        return this.#weatherInfo();
      case 'Day':
        return this.#dayInfo();
      case 'Moisture':
        return this.#moistureInfo();
      case 'Absence':
        return sim.lastAbsence;
      case 'Stamps':
        return sim.progress ? this.#stamps.info(sim.progress) : null;
      case 'Observations':
        return sim.observations
          ? this.#observations.info(sim.observations, sim.clock.worldMs)
          : null;
      case 'Chronicle':
        return this.#chronicle.info(sim.chronicle);
      case 'Gauges':
        return this.#gauges.info(sim.chronicle.gauges);
      default:
        return sim.colony ? this.#aboutColony(query, sim.colony) : null;
    }
  }

  /** The answers that need a colony. */
  #aboutColony(
    query: Extract<
      Query,
      {
        type:
          | 'Colony'
          | 'Ant'
          | 'Needs'
          | 'Waste'
          | 'Brood'
          | 'Losses'
          | 'ColonyLife'
          | 'Queen'
          | 'Favourites';
      }
    >,
    colony: Colony,
  ): QueryResults[Query['type']] {
    switch (query.type) {
      case 'Colony':
        return colonyInfo(colony);
      case 'Ant':
        return antDetail(colony, this.#activities, query.id);
      case 'Needs':
        return this.#needs ? this.#needs.evaluate(colony, this.#broodMoisture()) : null;
      case 'Brood':
        return this.#brood.info(colony, this.#zoneMoisture);
      case 'Losses':
        return lossesInfo(colony, this.#losses);
      case 'Queen':
        return queenInfo(colony);
      case 'Favourites':
        return this.#favourites.info(colony);
      case 'ColonyLife':
        return colonyLife(colony, this.#simulation.config.colonyName, this.#simulation.clock.bioMs);
      case 'Waste': {
        const { waste } = colony;
        return { version: waste.version, nestMg: waste.nestMg, middenMg: waste.middenMg };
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
      hoursSeen: hoursSeen(weather),
      slotStart: weather.slot * slotMs,
      slotMs,
      sheltering: parts.chain.shelters(weather.kind),
    };
  }

  /** A zone's soil moisture, or null without a garden. */
  readonly #zoneMoisture = (zone: number): number | null => {
    const moisture = this.#simulation.moisture;
    const parts = this.#moistureParts;
    return moisture && parts ? parts.rules.zone(moisture, zone) : null;
  };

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
    const shift = this.#simulation.temporary?.shift ?? null;
    const help = helpOf(this.#simulation.chronicle.gauges);
    const old = this.#directives;
    if (old?.version !== shares.version || this.#directivesShift !== shift || old.help !== help) {
      this.#directives = { version: shares.version, shares: shares.data(), shift, help };
      this.#directivesShift = shift;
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

/** The weather's hours of each kind since the game was made here (M2-06). */
function hoursSeen(weather: Weather): Record<WeatherKind, number> {
  const hours = {} as Record<WeatherKind, number>;
  for (const kind of WEATHER_KINDS) hours[kind] = weather.hoursSeen(kind);
  return hours;
}
