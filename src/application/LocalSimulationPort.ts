import { DIFFICULTIES } from '@content/balance/difficulty';
import { JOURNAL_BALANCE } from '@content/balance/journal';
import { PREY_BALANCE } from '@content/balance/prey';
import type { AntActivities } from '@domain/agents/AntActivity';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import { Passages } from '@domain/wilds/passages';
import { gardenGuest } from './alarmInfo';
import { type BirdAnswers, type BirdQuery, isBirdQuery } from './birdInfo';
import { feastInfo } from './feastInfo';
import { groundsInfo } from './groundsInfo';
import type { PlayerAnswers } from './playerInfo';
import { BroodAnswers, type BroodParts } from './queries/BroodAnswers';
import { BarnShells } from './queries/barnShells';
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
import { DirectivesAnswers } from './queries/directivesAnswers';
import { GaugeAnswers } from './queries/gaugeAnswers';
import { colonyLife, StampAnswers } from './queries/journalAnswers';
import { type JournalQuery, JournalTaskAnswers } from './queries/journalTaskAnswers';
import { laborInfo } from './queries/laborAnswers';
import type { MoundAnswers } from './queries/MoundAnswers';
import { MoistureAnswers, type MoistureParts } from './queries/moistureAnswers';
import type { ObservationDay } from './queries/observationAnswers';
import { FavouriteAnswers, queenInfo } from './queries/queenAnswers';
import type { ReasonAnswers } from './queries/reasonAnswers';
import { SightAnswers } from './queries/sightAnswers';
import { trailsInfo } from './queries/trailAnswers';
import type { UpgradeAnswers } from './queries/upgradeAnswers';
import { WeatherAnswers, type WeatherParts } from './queries/weatherAnswers';
import { yearInfo } from './queries/yearAnswers';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type { Query, QueryResult, QueryResults, SimulationPort } from './SimulationPort';
import type { SnapshotBuffer } from './SnapshotBuffer';
import { type SquadAnswers, squadAnswers } from './squadsInfo';
import { webInfo } from './webInfo';
import { wildsInfo } from './wildsInfo';
import { worksInfo } from './worksInfo';

/** What the player told the ants, and what comes of it. */
type Order =
  | 'Labor'
  | 'Reasons'
  | 'Directives'
  | 'Marks'
  | 'Squads'
  | 'Trails'
  | 'Works'
  | 'Player'
  | 'Smells';

/** What the port answers from besides the simulation; the measurement scene has fewer. */
export interface LocalPortParts {
  readonly snapshots?: SnapshotBuffer | null;
  /** What moves the ants, to say what each one is doing. */
  readonly activities?: AntActivities | null;
  /** Why the ants do what they do (M10-12). */
  readonly reasons?: ReasonAnswers;
  /** Works out the colony's meters. */
  readonly needs?: NeedsEvaluator | null;
  /** The colony's work (M1-06). */
  readonly labor?: ColonyLabor | null;
  /** Where the aphids sit on each garden plant (M1-07), by the plant's index. */
  readonly aphidSeats?: readonly Float32Array[];
  /** Where the aphid barn's lumps of soil lie (M3-02b). */
  readonly barnLumps?: readonly Float32Array[];
  /** The weather's chain, for the forecast, and how many hours it looks ahead (M1-09). */
  readonly weather?: WeatherParts | null;
  /** The moisture's rules, for the chambers' soil and the fields' layout (M1-09). */
  readonly moisture?: MoistureParts | null;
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
  /** The player in an ant (M9-02). */
  readonly player?: PlayerAnswers;
  /** The nest's chambers and their room (M3-02c). */
  readonly chambers?: ChamberAnswers | null;
  /** The robin's visits (MV-01). */
  readonly birds?: BirdAnswers;
  /** The mound's raised ground (M3-01b). */
  readonly mound?: MoundAnswers | null;
}

/** Runs the simulation on the main thread (enough for 1,000 ants; ADR-0001, ADR-0149). */
export class LocalSimulationPort implements SimulationPort, SimulationDriver, SaveSource {
  readonly snapshots: SnapshotBuffer | null;
  readonly #simulation: Simulation;
  readonly #events: EventBus;
  readonly #activities: AntActivities | null;
  readonly #reasons: ReasonAnswers | undefined;
  readonly #needs: NeedsEvaluator | null;
  readonly #labor: ColonyLabor | null;
  readonly #aphidSeats: readonly Float32Array[];
  readonly #barns: BarnShells;
  readonly #weather: WeatherAnswers | null;
  readonly #brood: BroodAnswers;
  readonly #stamps = new StampAnswers();
  readonly #tasks: JournalTaskAnswers;
  readonly #chronicle = new ChronicleAnswers();
  readonly #gauges = new GaugeAnswers();
  readonly #favourites = new FavouriteAnswers(JOURNAL_BALANCE.favourites);
  readonly #upgrades: UpgradeAnswers | null;
  readonly #squads: SquadAnswers | null;
  readonly #player: PlayerAnswers | undefined;
  readonly #losses: LossesParts | null;
  readonly #moisture: MoistureAnswers;
  readonly #birds: BirdAnswers | undefined;
  readonly #sight = new SightAnswers();
  readonly #directives: DirectivesAnswers;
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
    this.#reasons = parts.reasons;
    this.#needs = parts.needs ?? null;
    this.#labor = parts.labor ?? null;
    this.#aphidSeats = parts.aphidSeats ?? [];
    this.#barns = new BarnShells(parts.barnLumps ?? []);
    this.#weather = parts.weather ? new WeatherAnswers(parts.weather) : null;
    this.#moisture = new MoistureAnswers(simulation, parts.moisture ?? null);
    this.#directives = new DirectivesAnswers(simulation);
    this.#brood = new BroodAnswers(parts.brood ?? null);
    this.#losses = parts.losses ?? null;
    this.#upgrades = parts.upgrades ?? null;
    this.#player = parts.player;
    this.#birds = parts.birds;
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
    // Steering the ant (M9-02) is no order to save the game after: it comes all the time.
    if (command.type === 'SteerAnt') return;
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
    const asked: Query = query;
    if (isBirdQuery(asked)) return (this.#birds?.answer(asked) ?? null) as QueryResult<Q>;
    return this.#answer(asked) as QueryResult<Q>;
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

  #answer(query: Exclude<Query, BirdQuery>): QueryResults[Query['type']] {
    const sim = this.#simulation;
    if (query.type === 'FoodItem') return this.#sight.foodItem(sim, query.id);
    switch (query.type) {
      case 'Time':
      case 'Day':
      case 'Season':
        return clockAnswer(query.type, sim);
      case 'StateHash':
      case 'Game':
        return query.type === 'Game' ? { ...sim.config } : sim.stateHash();
      case 'Food':
      case 'Sight':
        return this.#sight.info(query.type, sim);
      case 'Aphids':
        return this.#sight.aphids(sim, this.#aphidSeats, this.#barns.info(sim.colony, sim.aphids));
      case 'Labor':
      case 'Reasons':
      case 'Directives':
      case 'Marks':
      case 'Squads':
      case 'Trails':
      case 'Works':
      case 'Player':
      case 'Smells':
        return this.#ordersInfo(query.type);
      case 'Prey':
      case 'Alarm':
      case 'Entrance':
        return gardenGuest(query, sim, PREY_BALANCE.leaveAheadMs, this.#birds?.danger ?? null);
      case 'Digging':
      case 'Mound':
        return this.#soilInfo(query.type);
      case 'Weather':
      case 'Feast':
      case 'Web':
      case 'Wilds':
      case 'Grounds':
      case 'Moisture':
        return this.#outdoorInfo(query.type);
      case 'Observations':
      case 'Sightings':
      case 'Missions':
      case 'Stamps':
      case 'Year':
      case 'Absence':
      case 'Chronicle':
      case 'Gauges':
        return this.#journalInfo(query.type);
      default:
        return sim.colony ? this.#aboutColony(query, sim.colony) : null;
    }
  }

  #journalInfo(type: JournalQuery): QueryResults[JournalQuery] {
    if (type === 'Observations' || type === 'Sightings' || type === 'Missions') {
      return this.#tasks.info(type, this.#simulation);
    }
    const { chronicle, progress, year, colony, config } = this.#simulation;
    if (type === 'Stamps') return progress ? this.#stamps.info(progress) : null;
    if (type === 'Year') return yearInfo(year, colony, config.difficulty);
    if (type === 'Absence') return this.#simulation.lastAbsence;
    if (type === 'Chronicle') return this.#chronicle.info(chronicle);
    return this.#gauges.info(chronicle.gauges);
  }

  /** The weather, the moisture it brings, the feast in the forest (M5-03b), the web, the areas (M7). */
  #outdoorInfo(
    type: 'Weather' | 'Feast' | 'Web' | 'Wilds' | 'Grounds' | 'Moisture',
  ): QueryResults[typeof type] {
    if (type === 'Feast') return feastInfo(this.#simulation);
    if (type === 'Web') return webInfo(this.#simulation);
    if (type === 'Wilds') return wildsInfo(this.#simulation);
    if (type === 'Grounds') return groundsInfo(this.#simulation);
    return type === 'Weather' ? this.#weatherInfo() : this.#moisture.info();
  }

  #weatherInfo(): QueryResults['Weather'] {
    const { weather, clock, day } = this.#simulation;
    return weather && this.#weather ? this.#weather.info(weather, clock.worldMs, day) : null;
  }

  /** The work split and the marks (M1-08), the squads (MS-05b), the trails (MS-06), the player's ant (M9-02). */
  #ordersInfo(type: Order): QueryResults[Order] {
    switch (type) {
      case 'Labor':
        return this.#labor ? laborInfo(this.#labor, this.#simulation.food) : null;
      case 'Reasons':
        return this.#reasons?.info() ?? null;
      case 'Directives':
        return this.#directives.directives();
      case 'Marks':
        return this.#directives.marks();
      case 'Squads':
        return this.#squads?.info() ?? null;
      case 'Trails':
        return trailsInfo(this.#simulation, this.#labor?.jobs ?? null);
      case 'Works':
        return worksInfo(this.#simulation, this.#labor?.jobs ?? null);
      case 'Player':
        return this.#player?.info() ?? null;
      case 'Smells':
        return this.#player?.smells() ?? [];
    }
  }

  /** The upgrade tree (M5-04): what its gates read now, and the points to spend. */
  #upgradesInfo(colony: Colony): QueryResults['Upgrades'] {
    const sim = this.#simulation;
    const facts = {
      stamps: sim.progress,
      rainSealed: sim.temporary?.seal.rainSealed ?? false,
      workers: colony.population.countBy('worker'),
      season: sim.season?.seasonAt(sim.clock.worldMs) ?? null,
      passages: new Passages(sim.wilds, sim.trails),
    };
    const observed = sim.observations?.made.length ?? 0;
    return this.#upgrades?.info(colony, facts, sim.missions?.points ?? 0, observed) ?? null;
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
          | 'Growth'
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
        return this.#needs ? this.#needs.evaluate(colony, this.#moisture.brood()) : null;
      case 'Brood':
        return this.#brood.info(colony, this.#moisture.zone);
      case 'Chambers': {
        const weather = this.#simulation.weather?.kind ?? null;
        return this.#chambers?.info(colony, weather, this.#moisture.zone) ?? null;
      }
      case 'Losses':
        return lossesInfo(colony, this.#losses);
      case 'Queen':
        return queenInfo(colony);
      case 'Favourites':
        return this.#favourites.info(colony);
      case 'Upgrades':
        return this.#upgradesInfo(colony);
      case 'Growth':
        return this.#upgrades?.growth(colony, this.#simulation) ?? null;
      case 'ColonyLife': {
        const { colonyName, difficulty } = this.#simulation.config;
        // Where the mode lets no successor follow, her death closes the story (M10-08).
        const { queenDies, queenSucceeds } = DIFFICULTIES[difficulty];
        const queenFinal = queenDies && !queenSucceeds;
        return colonyLife(colony, colonyName, this.#simulation.clock.bioMs, queenFinal);
      }
      case 'Waste':
        return wasteInfo(colony);
    }
  }
}
