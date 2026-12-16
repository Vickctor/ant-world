import { JOURNAL_BALANCE } from '@content/balance/journal';
import { PREY_BALANCE } from '@content/balance/prey';
import type { AntActivities } from '@domain/agents/AntActivity';
import type { MoistureRules } from '@domain/climate/MoistureRules';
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
import { preyInfo } from './preyInfo';
import { BroodAnswers, type BroodParts } from './queries/BroodAnswers';
import type { ChamberAnswers } from './queries/ChamberAnswers';
import { ChronicleAnswers } from './queries/chronicleAnswers';
import { dayInfo, timeInfo } from './queries/clockAnswers';
import {
  antDetail,
  colonyInfo,
  type LossesParts,
  lossesInfo,
  wasteInfo,
} from './queries/colonyAnswers';
import type { DiggingAnswers } from './queries/DiggingAnswers';
import { GaugeAnswers } from './queries/gaugeAnswers';
import { colonyLife, StampAnswers } from './queries/journalAnswers';
import { aphidsInfo, barnInfo, laborInfo } from './queries/laborAnswers';
import type { MoundAnswers } from './queries/MoundAnswers';
import { ObservationAnswers, type ObservationDay } from './queries/observationAnswers';
import { FavouriteAnswers, queenInfo } from './queries/queenAnswers';
import type { UpgradeAnswers } from './queries/upgradeAnswers';
import { WeatherAnswers, type WeatherParts } from './queries/weatherAnswers';
import { type RallyInfo, rallyInfo } from './rallyInfo';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  DirectivesInfo,
  FoodInfo,
  MarksInfo,
  MoistureInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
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
  /** Where the aphid barn's lumps of soil lie (M3-02b). */
  readonly barnLumps?: Float32Array;
  /** The weather's chain, for the forecast, and how many hours it looks ahead (M1-09). */
  readonly weather?: WeatherParts | null;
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
  /** The upgrades and the surplus (M2-08). */
  readonly upgrades?: UpgradeAnswers | null;
  /** The player's marked digging (M3-01). */
  readonly digging?: DiggingAnswers | null;
  /** The nest's chambers and their room (M3-02c). */
  readonly chambers?: ChamberAnswers | null;
  /** The mound's raised ground (M3-01b). */
  readonly mound?: MoundAnswers | null;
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
  readonly #barnLumps: Float32Array;
  readonly #weather: WeatherAnswers | null;
  readonly #brood: BroodAnswers;
  readonly #stamps = new StampAnswers();
  readonly #observations: ObservationAnswers;
  readonly #chronicle = new ChronicleAnswers();
  readonly #gauges = new GaugeAnswers();
  readonly #favourites = new FavouriteAnswers(JOURNAL_BALANCE.favourites);
  readonly #upgrades: UpgradeAnswers | null;
  readonly #losses: LossesParts | null;
  readonly #moistureParts: LocalPortParts['moisture'];
  #moisture: MoistureInfo | null = null;
  /** The last food answer, kept while the garden's version stays the same. */
  #food: FoodInfo | null = null;
  /** The last directives and marks answers, kept while their versions stay the same. */
  #directives: DirectivesInfo | null = null;
  /** The shift `#directives` was made with (M2-06b). */
  #directivesShift: SavedShift | null = null;
  #directivesWorkers = -1;
  #marks: MarksInfo | null = null;
  readonly #digging: DiggingAnswers | null;
  readonly #mound: MoundAnswers | null;
  readonly #chambers: ChamberAnswers | null;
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
    this.#barnLumps = parts.barnLumps ?? new Float32Array(0);
    this.#weather = parts.weather ? new WeatherAnswers(parts.weather) : null;
    this.#moistureParts = parts.moisture ?? null;
    this.#brood = new BroodAnswers(parts.brood ?? null);
    this.#losses = parts.losses ?? null;
    this.#upgrades = parts.upgrades ?? null;
    this.#digging = parts.digging ?? null;
    this.#mound = parts.mound ?? null;
    this.#chambers = parts.chambers ?? null;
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

  step(wallMs: EpochMs, aheadMs = 0): void {
    this.#simulation.step(wallMs, aheadMs);
    this.snapshots?.advanceClock(this.#simulation.clock.simMs);
  }

  hold(wallMs: EpochMs): void {
    this.#simulation.hold(wallMs);
  }

  flushEvents(): void {
    this.#events.flush();
  }

  #answer(query: Query): QueryResults[Query['type']] {
    const sim = this.#simulation;
    switch (query.type) {
      case 'Time':
        return timeInfo(sim);
      case 'StateHash':
        return sim.stateHash();
      case 'Game':
        return { ...sim.config };
      case 'Food':
        return this.#foodInfo();
      case 'Aphids':
        return sim.aphids
          ? aphidsInfo(sim.aphids, this.#aphidSeats, barnInfo(sim.colony, this.#barnLumps))
          : null;
      case 'Labor':
        return this.#labor ? laborInfo(this.#labor, sim.food) : null;
      case 'Directives':
        return this.#directivesInfo();
      case 'Marks':
        return this.#marksInfo();
      case 'Rally':
        return this.#rallyInfo();
      case 'Prey':
        return preyInfo(sim.prey, query.id, sim.clock, PREY_BALANCE.leaveAheadMs);
      case 'Digging':
      case 'Mound':
        return this.#soilInfo(query.type);
      case 'Weather':
        return sim.weather && this.#weather
          ? this.#weather.info(sim.weather, sim.clock.worldMs)
          : null;
      case 'Day':
        return dayInfo(sim.day);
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

  /** The marked digging (M3-01) and the mound it raises (M3-01b). */
  #soilInfo(type: 'Digging' | 'Mound'): QueryResults['Digging' | 'Mound'] {
    return (type === 'Digging' ? this.#digging?.info() : this.#mound?.info()) ?? null;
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
          | 'Favourites'
          | 'Upgrades'
          | 'Chambers';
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
      case 'Chambers': {
        const weather = this.#simulation.weather?.kind ?? null;
        return this.#chambers?.info(colony, weather, this.#zoneMoisture) ?? null;
      }
      case 'Losses':
        return lossesInfo(colony, this.#losses);
      case 'Queen':
        return queenInfo(colony);
      case 'Favourites':
        return this.#favourites.info(colony);
      case 'Upgrades':
        return this.#upgrades?.info(colony, this.#simulation.progress) ?? null;
      case 'ColonyLife':
        return colonyLife(colony, this.#simulation.config.colonyName, this.#simulation.clock.bioMs);
      case 'Waste':
        return wasteInfo(colony);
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

  /** A zone's soil moisture, or null without a garden. */
  readonly #zoneMoisture = (zone: number): number | null => {
    const moisture = this.#simulation.moisture;
    const parts = this.#moistureParts;
    return moisture && parts ? parts.rules.zone(moisture, zone) : null;
  };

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
    const workers = this.#simulation.colony?.population.countBy('worker') ?? 0;
    const old = this.#directives;
    const same = old?.version === shares.version && this.#directivesWorkers === workers;
    if (!same || this.#directivesShift !== shift || old.help !== help) {
      this.#directives = { version: shares.version, shares: shares.crewOf(workers), shift, help };
      this.#directivesWorkers = workers;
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

  #rallyInfo(): RallyInfo | null {
    const { rally, colony, shares, food, clock } = this.#simulation;
    if (!rally || !colony || !shares) return null;
    const free = shares.crewOf(colony.population.countBy('worker')).reserve;
    return rallyInfo(rally, free, food, clock.worldMs);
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
}
