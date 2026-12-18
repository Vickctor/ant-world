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
import { gardenGuest } from './alarmInfo';
import { BroodAnswers, type BroodParts } from './queries/BroodAnswers';
import type { ChamberAnswers } from './queries/ChamberAnswers';
import { ChronicleAnswers } from './queries/chronicleAnswers';
import { clockAnswer } from './queries/clockAnswers';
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
import { JournalTaskAnswers } from './queries/journalTaskAnswers';
import { barnInfo, laborInfo } from './queries/laborAnswers';
import type { MoundAnswers } from './queries/MoundAnswers';
import type { ObservationDay } from './queries/observationAnswers';
import { FavouriteAnswers, queenInfo } from './queries/queenAnswers';
import { SightAnswers } from './queries/sightAnswers';
import { trailsInfo } from './queries/trailAnswers';
import type { UpgradeAnswers } from './queries/upgradeAnswers';
import { WeatherAnswers, type WeatherParts } from './queries/weatherAnswers';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  DirectivesInfo,
  MarksInfo,
  MoistureInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
} from './SimulationPort';
import type { SnapshotBuffer } from './SnapshotBuffer';
import { type SquadAnswers, squadAnswers } from './squadsInfo';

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
  readonly #tasks: JournalTaskAnswers;
  readonly #chronicle = new ChronicleAnswers();
  readonly #gauges = new GaugeAnswers();
  readonly #favourites = new FavouriteAnswers(JOURNAL_BALANCE.favourites);
  readonly #upgrades: UpgradeAnswers | null;
  readonly #squads: SquadAnswers | null;
  readonly #losses: LossesParts | null;
  readonly #moistureParts: LocalPortParts['moisture'];
  #moisture: MoistureInfo | null = null;
  readonly #sight = new SightAnswers();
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
    this.#squads = squadAnswers(simulation, parts.labor);
    this.#digging = parts.digging ?? null;
    this.#mound = parts.mound ?? null;
    this.#chambers = parts.chambers ?? null;
    this.#tasks = new JournalTaskAnswers(parts.observationDay ?? null);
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
      case 'Day':
      case 'Season':
        return clockAnswer(query.type, sim);
      case 'StateHash':
        return sim.stateHash();
      case 'Game':
        return { ...sim.config };
      case 'Food':
      case 'Sight':
        return this.#sight.info(query.type, sim);
      case 'FoodItem':
        return this.#sight.foodItem(sim, query.id);
      case 'Aphids':
        return this.#sight.aphids(sim, this.#aphidSeats, barnInfo(sim.colony, this.#barnLumps));
      case 'Labor':
        return this.#labor ? laborInfo(this.#labor, sim.food) : null;
      case 'Directives':
        return this.#directivesInfo();
      case 'Marks':
        return this.#marksInfo();
      case 'Squads':
      case 'Trails':
        return this.#ordersInfo(query.type);
      case 'Prey':
      case 'Alarm':
      case 'Entrance':
        return gardenGuest(query, sim, PREY_BALANCE.leaveAheadMs);
      case 'Digging':
      case 'Mound':
        return this.#soilInfo(query.type);
      case 'Weather':
        return this.#weatherInfo();
      case 'Moisture':
        return this.#moistureInfo();
      case 'Absence':
        return sim.lastAbsence;
      case 'Stamps':
        return sim.progress ? this.#stamps.info(sim.progress) : null;
      case 'Observations':
      case 'Missions':
        return this.#tasks.info(query.type, sim);
      case 'Chronicle':
        return this.#chronicle.info(sim.chronicle);
      case 'Gauges':
        return this.#gauges.info(sim.chronicle.gauges);
      default:
        return sim.colony ? this.#aboutColony(query, sim.colony) : null;
    }
  }

  #weatherInfo(): QueryResults['Weather'] {
    const { weather, clock, day } = this.#simulation;
    return weather && this.#weather ? this.#weather.info(weather, clock.worldMs, day) : null;
  }

  /** What the free ants are sent to do: the squads (MS-05b) and the trails (MS-06). */
  #ordersInfo(type: 'Squads' | 'Trails'): QueryResults['Squads' | 'Trails'] {
    return type === 'Squads' ? (this.#squads?.info() ?? null) : trailsInfo(this.#simulation);
  }

  /** The upgrade tree (M5-04): what its gates read now, and the points to spend. */
  #upgradesInfo(colony: Colony): QueryResults['Upgrades'] {
    const sim = this.#simulation;
    const facts = {
      stamps: sim.progress,
      rainSealed: sim.temporary?.seal.rainSealed ?? false,
      workers: colony.population.countBy('worker'),
      season: sim.season?.seasonAt(sim.clock.worldMs) ?? null,
    };
    return this.#upgrades?.info(colony, facts, sim.missions?.points ?? 0) ?? null;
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
        return this.#upgradesInfo(colony);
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
        snowMm: moisture.snowMm,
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
    const inSquads = this.#simulation.squads?.size ?? 0;
    const same =
      old?.version === shares.version &&
      old.inSquads === inSquads &&
      this.#directivesWorkers === workers;
    if (!same || this.#directivesShift !== shift || old.help !== help) {
      this.#directives = {
        version: shares.version,
        shares: shares.crewOf(workers),
        inSquads,
        shift,
        help,
      };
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
}
