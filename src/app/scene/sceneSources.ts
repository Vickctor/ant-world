import type { ChambersInfo } from '@application/chamberInfo';
import type { FoeController } from '@application/controllers/FoeController';
import type { PreyController } from '@application/controllers/PreyController';
import type { DiggingInfo } from '@application/diggingInfo';
import type { EntranceInfo } from '@application/entranceInfo';
import type { TrailsInfo } from '@application/gardenInfo';
import type { MoundInfo } from '@application/moundInfo';
import type {
  BroodInfo,
  DayInfo,
  MoistureInfo,
  SightInfo,
  WasteInfo,
  WeatherInfo,
} from '@application/SimulationPort';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { SeasonInfo } from '@application/seasonInfo';
import type { PostInfo } from '@application/squadsInfo';
import type { WebInfo } from '@application/webInfo';
import type { WildInfo } from '@application/wildsInfo';
import type { WorksInfo } from '@application/worksInfo';
import type { Zone } from '@domain/world/Zone';
import type { RoamerSources } from './animal/RoamerLayer';
import type { BeastSources } from './beast/BeastLayer';
import type { BirdSources } from './bird/BirdLayer';
import type { FeedbackFeed } from './FeedbackFeed';
import type { FlightSources } from './flight/SwarmView';
import type { SquadsShown } from './GardenLayer';
import type { SightingBook } from './watch/SightingWatcher';

/**
 * The weather and the soil's moisture (M1-09), the colony's waste (M1-10) and the time of day
 * (M1-12), asked for as often as the food.
 */
export interface ClimateSources {
  readonly weather: () => WeatherInfo | null;
  /** The time of day (M1-12): the light, the haze and the dew follow it. */
  readonly day: () => DayInfo | null;
  readonly moisture: () => MoistureInfo | null;
  /** The colony's waste (M1-10): the midden's pile follows it. */
  readonly waste: () => WasteInfo | null;
  /** The web across the ants' way (M7-06). */
  readonly web?: (() => WebInfo | null) | undefined;
  /** The bird on the clearing (MV-01). */
  readonly bird?: BirdSources | undefined;
  /** Those that lie in wait for the ants, and the ladybird (MV-04). */
  readonly beasts?: BeastSources | undefined;
  /** The hedgehog or the squirrel passing through (MV-05). */
  readonly roamer?: RoamerSources | undefined;
  /** The winged ants in the nest, and their flight (M6). */
  readonly flight?: FlightSources | undefined;
  /** The journal's page of the animals watched (MV-06). */
  readonly sightings?: SightingBook | undefined;
  /** The forest's special areas (M7-07). */
  readonly wilds?: (() => readonly WildInfo[]) | undefined;
  /** The rampart and the depots (M8-03). */
  readonly works?: (() => WorksInfo | null) | undefined;
  /** The colony's young (M2-01): the brood chamber's piles follow them. */
  readonly brood: () => BroodInfo | null;
  /** The chambers and what is put by in them (MR-03). */
  readonly chambers?: () => ChambersInfo | null;
  /** The player's squads, and the one planned (MS-05b). */
  readonly squads?: () => SquadsShown;
  /** The guard posts (MS-10). */
  readonly posts?: () => readonly PostInfo[];
  /** The player's pheromone trails (MS-06). */
  readonly trails?: () => TrailsInfo | null;
  /** The player's dig marks (M3-01): their outlines on the cut face follow them. */
  readonly digging?: () => DiggingInfo | null;
  /** The mound the diggers raise (M3-01b): the garden's ground follows it. */
  readonly mound?: () => MoundInfo | null;
  /** How lately ants walked the ground (MS-04). */
  readonly sight?: () => SightInfo | null;
  /** The nest entrance (MS-07): the soil the workers fill it with. */
  readonly entrance?: () => EntranceInfo | null;
  /** The garden's year (M4-01b): the season's colours, the frost and the light follow it. */
  readonly season?: () => SeasonInfo | null;
  /** The nest's zones by id (M3-02): a dug brood chamber gets its piles of young. */
  readonly zones?: readonly Zone[];
  /** The events that get a small light (M5-02); without it the scene shows none. */
  readonly feedback?: FeedbackFeed;
}

/** The garden's living insects (MS-08): their snapshots and the one whose card is open. */
export interface PreySources {
  readonly snapshots: SnapshotBuffer;
  readonly picked: PreyController;
  /** The marks over the insects clicked and pointed at. */
  readonly foes?: FoeController;
}
