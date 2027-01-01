import type { AntActivity } from '@domain/agents/AntActivity';
import type { PeckAim } from '@domain/bird/BirdSystem';
import type { Feather } from '@domain/bird/BirdVisits';
import type { Caste } from '@domain/colony/Ant';
import type { DepartureCause } from '@domain/colony/Departed';
import type { NeedsReport } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { BioMs, EpochMs, SimMs } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { Command } from '@domain/sim/Command';
import type { GamePhase } from '@domain/time/GamePhase';
import type { TimePolicy } from '@domain/time/TimePolicy';
import type { AlarmInfo } from './alarmInfo';
import type { BeastsInfo } from './beastInfo';
import type { BirdInfo, RoamerInfo } from './birdInfo';
import type { BroodInfo } from './broodInfo';
import type { ChambersInfo } from './chamberInfo';
import type { DiggingInfo } from './diggingInfo';
import type { EntranceInfo } from './entranceInfo';
import type { FeastInfo } from './feastInfo';
import type { FlightInfo } from './flightInfo';
import type {
  AphidsInfo,
  DirectivesInfo,
  FoodInfo,
  FoodItemDetail,
  LaborInfo,
  MarksInfo,
  SightInfo,
  TrailsInfo,
} from './gardenInfo';
import type { GroundsInfo } from './groundsInfo';
import type { GrowthInfo } from './growthInfo';
import type { MoundInfo } from './moundInfo';
import type { PlayerInfo, SmellInfo } from './playerInfo';
import type { PreyInfo } from './preyInfo';
import type { ChronicleInfo } from './queries/chronicleAnswers';
import type { GaugesInfo } from './queries/gaugeAnswers';
import type { ColonyLifeInfo, StampsInfo } from './queries/journalAnswers';
import type { SightingsInfo } from './queries/journalTaskAnswers';
import type { MoistureInfo } from './queries/MoistureInfo';
import type { MissionsInfo } from './queries/missionAnswers';
import type { ObservationsInfo } from './queries/observationAnswers';
import type { FavouritesInfo, QueenInfo } from './queries/queenAnswers';
import type { ReasonsInfo } from './queries/reasonAnswers';
import type { UpgradesInfo } from './queries/upgradeAnswers';
import type { YearInfo } from './queries/yearAnswers';
import type { SnapshotBuffer } from './SnapshotBuffer';
import type { SeasonInfo } from './seasonInfo';
import type { SquadsInfo } from './squadsInfo';
import type { DayInfo, WeatherInfo } from './weatherInfo';
import type { WebInfo } from './webInfo';
import type { WildInfo } from './wildsInfo';
import type { WorksInfo } from './worksInfo';

/** The aphid seats' layout, for the view (which may import only types from the domain). */
export { APHID_SEAT_FLOATS } from '@domain/world/PlantStem';
export type {
  AphidColonyInfo,
  AphidsInfo,
  BarnInfo,
  DirectivesInfo,
  FoodInfo,
  FoodItemDetail,
  FoodItemInfo,
  JobInfo,
  LaborInfo,
  MarkInfo,
  MarksInfo,
  ShiftInfo,
  SightInfo,
  TripInfo,
} from './gardenInfo';

/** Time settings and clocks, as plain data. */
export interface TimeInfo {
  readonly tick: number;
  readonly simMs: SimMs;
  readonly bioMs: BioMs;
  readonly wallMs: EpochMs;
  /** The garden's time (M1-05). */
  readonly worldMs: EpochMs;
  readonly phase: GamePhase;
  readonly bioScale: number;
  readonly bioScaleOverride: number | null;
  readonly worldScale: number;
  readonly worldScaleOverride: number | null;
  readonly offline: TimePolicy['offline'];
}

/** One ant of the colony, as plain data. */
export interface AntInfo {
  readonly id: number;
  readonly caste: Caste;
  readonly name: string;
  readonly bornAt: BioMs;
}

/** The colony's ants, as plain data, in the order they joined (the queen first). */
export interface ColonyInfo {
  readonly ants: readonly AntInfo[];
}

/** What an ant has done so far (M2-03): its card's life story. */
export interface LifeInfo {
  /** Loads of food carried home, trips to the aphids, rounds of feeding, loads carried out. */
  readonly loads: number;
  readonly milkings: number;
  readonly feedings: number;
  readonly cleanings: number;
  /** Pellets of soil dug and carried out to the mound (M3-03). */
  readonly pellets: number;
  /** Tasks seen through as a squad's leader (M10-04). */
  readonly led: number;
  /** Biological time of its first trip outside, first load and first milking; null: not yet. */
  readonly firstOutAt: BioMs | null;
  readonly firstLoadAt: BioMs | null;
  readonly firstMilkingAt: BioMs | null;
}

/**
 * One ant and what it is doing now, for its card (M1-03), with its life story (M2-03). An ant
 * the player knew that is gone is still answered, from the colony's memory: `gone` says when
 * and how it left.
 */
export interface AntDetail extends AntInfo {
  /** Null while nothing moves it. */
  readonly activity: AntActivity | null;
  readonly life: LifeInfo;
  /** The player knows it: renamed, picked or followed. */
  readonly familiar: boolean;
  /** One of the player's favourites (M2-07d); a memory keeps whether it was. */
  readonly favourite: boolean;
  /** On its way out of the garden for good (where nobody dies). */
  readonly leaving: boolean;
  /** How much more than a usual worker it carries, in per cent (M2-08); 0 for a memory. */
  readonly biggerPercent: number;
  /** A big worker raised as a soldier (M8-01b); a memory does not say. */
  readonly soldier: boolean;
  readonly gone: { readonly at: BioMs; readonly cause: DepartureCause } | null;
}

/** What the game was started with (M2-03): it keeps them for its whole life. */
export interface GameInfo {
  readonly seed: number;
  readonly difficulty: DifficultyId;
  /** Empty when the colony has no name (a save from before M2-03). */
  readonly colonyName: string;
}

/** One lack the colony bears: biological days of it behind, and its patience with it. */
export interface LackInfo {
  readonly days: number;
  readonly graceDays: number;
}

/** Hunger, thirst and what they have cost (M2-03); the debug panel shows it. */
export interface LossesInfo {
  readonly hunger: LackInfo;
  readonly thirst: LackInfo;
  /** How fast the ants walk now, 0 … 1. */
  readonly pace: number;
  /** 0 … 1; null without a queen. */
  readonly queenCondition: number | null;
  /** The bodies lying about, and those of them in the nest. */
  readonly bodies: number;
  readonly bodiesInNest: number;
  /** The ants the colony remembers. */
  readonly remembered: number;
}

export type { BroodChamberInfo, BroodCohortInfo, BroodInfo } from './broodInfo';
export type { DayInfo, DewForecast, StormInfo, WeatherInfo } from './weatherInfo';
export type { MoistureInfo };

/** The colony's waste (M1-10, mg): in the nest, and on the midden. */
export interface WasteInfo {
  /** Grows when the midden does. */
  readonly version: number;
  readonly nestMg: number;
  readonly middenMg: number;
  /** The mouldy part of what lies in the nest (M10-03). */
  readonly mouldMg: number;
  /** What of it lies in the waste chambers (M8-24). */
  readonly apartMg: number;
}

/** Serializable read requests, so the simulation can later move to a worker unchanged. */
export type Query =
  | { readonly type: 'Time' }
  | { readonly type: 'StateHash' }
  | { readonly type: 'Colony' }
  | { readonly type: 'Ant'; readonly id: number }
  | { readonly type: 'Needs' }
  | { readonly type: 'Food' }
  | { readonly type: 'FoodItem'; readonly id: number }
  | { readonly type: 'Sight' }
  | { readonly type: 'Aphids' }
  | { readonly type: 'Labor' }
  | { readonly type: 'Directives' }
  /** Why the ants do what they do (M10-12). */
  | { readonly type: 'Reasons' }
  | { readonly type: 'Marks' }
  | { readonly type: 'Squads' }
  /** The ant the player is in (M9-02). */
  | { readonly type: 'Player' }
  /** What she smells round her (M9-04). */
  | { readonly type: 'Smells' }
  | { readonly type: 'Trails' }
  | { readonly type: 'Prey'; readonly id: number }
  | { readonly type: 'Alarm' }
  | { readonly type: 'Entrance' }
  | { readonly type: 'Weather' }
  | { readonly type: 'Feast' }
  | { readonly type: 'Web' }
  | { readonly type: 'Bird' }
  /** What the bird's peck, its deed number `act`, goes for (MV-02). */
  | { readonly type: 'BirdAim'; readonly act: number }
  | { readonly type: 'Feather' }
  /** Those that lie in wait for the ants, and the ladybird on the aphids (MV-04). */
  | { readonly type: 'Beasts' }
  /** The hedgehog or the squirrel passing through (MV-05). */
  | { readonly type: 'Roamer' }
  | { readonly type: 'Wilds' }
  | { readonly type: 'Works' }
  | { readonly type: 'Grounds' }
  /** The colony's next growth level (MJ-02). */
  | { readonly type: 'Growth' }
  | { readonly type: 'Day' }
  | { readonly type: 'Season' }
  | { readonly type: 'Moisture' }
  | { readonly type: 'Waste' }
  | { readonly type: 'Brood' }
  | { readonly type: 'Game' }
  | { readonly type: 'Losses' }
  | { readonly type: 'Absence' }
  | { readonly type: 'ColonyLife' }
  | { readonly type: 'Stamps' }
  | { readonly type: 'Observations' }
  | { readonly type: 'Sightings' }
  | { readonly type: 'Missions' }
  /** The colony's year (M10-10). */
  | { readonly type: 'Year' }
  /** The winged ants and the nuptial flight (M6). */
  | { readonly type: 'Flight' }
  | { readonly type: 'Chronicle' }
  | { readonly type: 'Queen' }
  | { readonly type: 'Favourites' }
  | { readonly type: 'Upgrades' }
  | { readonly type: 'Chambers' }
  | { readonly type: 'Gauges' }
  | { readonly type: 'Digging' }
  | { readonly type: 'Mound' };

export interface QueryResults {
  readonly Time: TimeInfo;
  readonly StateHash: number;
  /** Null where there is no colony (the measurement scene). */
  readonly Colony: ColonyInfo | null;
  /** Null when there is no such ant. */
  readonly Ant: AntDetail | null;
  /** The colony's meters, worked out from its stores (M1-04); null without a colony. */
  readonly Needs: NeedsReport | null;
  /** The same object while nothing changed; null without a garden. */
  readonly Food: FoodInfo | null;
  /** A piece of food in view (M5-02e), a new object every time; null when it is not. */
  readonly FoodItem: FoodItemDetail | null;
  /** How lately ants walked the ground (MS-04); null where everything is seen. */
  readonly Sight: SightInfo | null;
  /** A new object every time (the honeydew flows); null without a garden. */
  readonly Aphids: AphidsInfo | null;
  /** Null where the ants do not work (the measurement scene). */
  readonly Labor: LaborInfo | null;
  /** The same object while the split stays; null without a colony. */
  readonly Directives: DirectivesInfo | null;
  readonly Reasons: ReasonsInfo | null;
  /** The same object while the marks stay; null without a garden. */
  readonly Marks: MarksInfo | null;
  /** The player's squads (MS-05b); a new object every time; null without a colony. */
  readonly Squads: SquadsInfo | null;
  readonly Player: PlayerInfo | null;
  readonly Smells: readonly SmellInfo[];
  /** The player's pheromone trails (MS-06); a new object every time; null without a colony. */
  readonly Trails: TrailsInfo | null;
  /** One of the garden's living insects (MS-08), a new object every time; null when it is gone. */
  readonly Prey: PreyInfo | null;
  /** The alarm and the spider (MS-11), a new object every time; null without a colony. */
  readonly Alarm: AlarmInfo | null;
  readonly Entrance: EntranceInfo | null;
  /** The player's marked digging (M3-01); the same object while nothing changed; null without one. */
  readonly Digging: DiggingInfo | null;
  /** The ground raised by the mound (M3-01b); the same object while it is unchanged. */
  readonly Mound: MoundInfo | null;
  /** A new object every time; null without a garden. */
  readonly Weather: WeatherInfo | null;
  /** The nuptial flight (M6), a new object every time; null without a queen or a year. */
  readonly Flight: FlightInfo | null;
  /** The great feast in the forest (M5-03b), a new object every time; null for none. */
  readonly Feast: FeastInfo | null;
  /** The web across the ants' way (M7-06), a new object every time; null for none. */
  readonly Web: WebInfo | null;
  /** The bird on the clearing (MV-01), a new object every time; null for none. */
  readonly Bird: BirdInfo | null;
  readonly BirdAim: PeckAim | null;
  /** The feather a bird left on the clearing (MV-02); null for none. */
  readonly Feather: Feather | null;
  /** A new object every time; null without a garden. */
  readonly Beasts: BeastsInfo | null;
  readonly Roamer: RoamerInfo | null;
  /** The forest's special areas (M7-07), known or not; none without a garden. */
  readonly Wilds: readonly WildInfo[];
  /** The rampart and the depots (M8-03), a new object every time; null without a colony. */
  readonly Works: WorksInfo | null;
  readonly Grounds: GroundsInfo | null;
  readonly Growth: GrowthInfo | null;
  /** A new object every time; null without a garden. */
  readonly Day: DayInfo | null;
  /** The game's year (M4-01); a new object every time. */
  readonly Season: SeasonInfo | null;
  /** The same object while the moisture stays; null without a garden. */
  readonly Moisture: MoistureInfo | null;
  /** A new object every time; null without a colony. */
  readonly Waste: WasteInfo | null;
  /** The same cohorts while the brood's version stays; null without a colony (M2-01). */
  readonly Brood: BroodInfo | null;
  readonly Game: GameInfo;
  /** A new object every time; null without a colony (M2-03). */
  readonly Losses: LossesInfo | null;
  /** The latest absence's summary, if one is kept (M2-06). */
  readonly Absence: AbsenceRecord | null;
  /** The colony's life in brief; null without a colony (M2-06). */
  readonly ColonyLife: ColonyLifeInfo | null;
  /** The same object while nothing changed; null without a colony (M2-07). */
  readonly Stamps: StampsInfo | null;
  /** The same object while nothing changed; null without a colony (M2-07b). */
  readonly Observations: ObservationsInfo | null;
  /** The animals and scenes the player has watched (MV-06); null without a colony. */
  readonly Sightings: SightingsInfo | null;
  /** The same object while nothing changed; null without a colony (MS-22a). */
  readonly Missions: MissionsInfo | null;
  readonly Year: YearInfo | null;
  /** The colony's story and days, the same object while nothing changed (M2-07c). */
  readonly Chronicle: ChronicleInfo;
  /** The queen, alive or remembered; null without a colony or before she came (M2-07d). */
  readonly Queen: QueenInfo | null;
  /** The living favourites, the same object while nothing changed; null without a colony. */
  readonly Favourites: FavouritesInfo | null;
  /** The upgrades and the surplus, the same object while nothing changed; null without one. */
  readonly Upgrades: UpgradesInfo | null;
  /** The nest's chambers, what lies in them and how much fits (M3-02c); null without a nest. */
  readonly Chambers: ChambersInfo | null;
  /** The gauges' levels, the same object while none changed; null before they were read. */
  readonly Gauges: GaugesInfo | null;
}

export type QueryResult<Q extends Query> = QueryResults[Q['type']];

/**
 * The only way views and controllers reach the model: commands in, queries and events out.
 * Views never hold live model objects; the 3D view reads the ants from the render snapshots.
 */
export interface SimulationPort {
  /** The last two render snapshots; null where nothing is simulated to draw yet. */
  readonly snapshots: SnapshotBuffer | null;
  /** Queues a command for the next tick; a rejection arrives as a `CommandRejected` event. */
  send(command: Command): void;
  query<Q extends Query>(query: Q): QueryResult<Q>;
  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe;
}
