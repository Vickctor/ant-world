import type { AmbushWatch } from '../ambush/Ambush';
import type { BirdWatch } from '../bird/BirdWatch';
import type { Moisture } from '../climate/Moisture';
import type { Weather } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { RngStreams } from '../core/RngStreams';
import type { NuptialFlight } from '../flight/NuptialFlight';
import type { Chronicle } from '../journal/Chronicle';
import type { ColonyLabor } from '../labor/ColonyLabor';
import type { WorkShares } from '../labor/WorkShares';
import type { LadybirdWatch } from '../ladybird/LadybirdWatch';
import type { MissionLog } from '../missions/MissionLog';
import type { NestDigging } from '../nest/NestDigging';
import type { TemporaryDirectives } from '../notes/TemporaryDirectives';
import type { PreyHerd } from '../prey/PreyHerd';
import type { MilestoneTracker } from '../progress/MilestoneTracker';
import type { ObservationLog } from '../progress/ObservationLog';
import type { SightingLog } from '../progress/SightingLog';
import type { VoxelGrid } from '../soil/VoxelGrid';
import type { Squads } from '../squad/Squads';
import type { Story } from '../story/Story';
import type { DayCycle } from '../time/DayCycle';
import type { GameClock } from '../time/GameClock';
import type { SeasonClock } from '../time/SeasonClock';
import type { TimeController } from '../time/TimeController';
import type { Trails } from '../trail/Trails';
import type { WebWatch } from '../web/WebWatch';
import type { Wilds } from '../wilds/Wilds';
import type { Earthworks } from '../works/Earthworks';
import type { AphidColonies } from '../world/AphidColony';
import type { ForageGrounds } from '../world/ForageGrounds';
import type { GardenSight } from '../world/GardenSight';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { NestZones } from '../world/NestZones';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { SurfaceRaise } from '../world/SurfaceRaise';
import type { YearBook } from '../year/YearBook';
import type { GameConfig } from './GameConfig';

/**
 * The mutable model, as systems and command handlers see it. It grows with the game
 * (colony, habitats, progress); the Simulation is the only thing that steps it.
 * Everything in it goes into the save (`serialize`, `hydrate`).
 */
export interface SimState {
  readonly config: GameConfig;
  readonly clock: GameClock;
  readonly time: TimeController;
  readonly rng: RngStreams;
  /** The nest slice's soil, where there is one (the measurement scene; a Habitat from M1-01). */
  readonly nest: VoxelGrid | null;
  /** The player's colony: who its ants are (M1-02). */
  readonly colony: Colony | null;
  /** The food lying in the garden (M1-05); null where there is no garden. */
  readonly food: SurfaceFood | null;
  /** The aphids on the garden's plants (M1-07); null where there is no garden. */
  readonly aphids: AphidColonies | null;
  /**
   * Where the colony's ants are and what they are doing, the jobs and trip times (M1-06,
   * ADR-0024). Built with the navigation graphs, so `hydrate` leaves it null and the game
   * puts it back from the save; null without a colony.
   */
  readonly labor: ColonyLabor | null;
  /**
   * The garden's living insects (MS-08). They walk the navigation graphs too, so `hydrate`
   * leaves them null and the game puts them back from the save; null without a garden.
   */
  readonly prey: PreyHerd | null;
  /** What the colony's ants have seen of the garden (MS-04); null: everything is seen. */
  readonly sight: GardenSight | null;
  /** The player's split of the outside work (M1-08); null without a colony. */
  readonly shares: WorkShares | null;
  /** The shift a decision note's answer set going (M2-06b); null without a colony. */
  readonly temporary: TemporaryDirectives | null;
  /** The player's squads (MS-05b); null without a colony. */
  readonly squads: Squads | null;
  /** The player's pheromone trails (MS-06); null without a colony. */
  readonly trails: Trails | null;
  /** The player's marks on the garden (M1-08); null where there is no garden. */
  readonly marks: MarkRegistry | null;
  /** The foraging grounds (MJ-01): how rich each area is, and the chosen one; null without a garden. */
  readonly grounds: ForageGrounds | null;
  /** The player's marked digging and the soil carried out (M3-01); null without a colony. */
  readonly digging: NestDigging | null;
  /** The garden's ground raised by the mound (M3-01b); null before the world is restored. */
  readonly mound: SurfaceRaise | null;
  /** The nest's chambers with a purpose, the dug ones too (M3-02); null before restoring. */
  readonly zones: NestZones | null;
  /** The garden's weather (M1-09); null where there is no garden. */
  readonly weather: Weather | null;
  /** The forest's storyteller (M5-03a): when its next great event comes; null without a garden. */
  readonly story: Story | null;
  /** The winged ants and the nuptial flights (M6); null without a garden. */
  readonly flight: NuptialFlight | null;
  /** The web spider and its web (M7-06); null without a garden. */
  readonly webs: WebWatch | null;
  /** The forest's special areas (M7-07); null without a garden. */
  readonly wilds: Wilds | null;
  /** The birds' visits (MV-02); null without a garden. */
  readonly birds: BirdWatch | null;
  /** Those that lie in wait for the ants, and the grown ladybirds (MV-04); null without a garden. */
  readonly ambushes: AmbushWatch | null;
  readonly ladybirds: LadybirdWatch | null;
  /** The earthworks in the garden (M8-03): the rampart, the depots; null without a colony. */
  readonly works: Earthworks | null;
  /** The soil's moisture, ground and nest (M1-09); null where there is no garden. */
  readonly moisture: Moisture | null;
  /** The garden's time of day and the player's day setting (M1-12); null without a garden. */
  readonly day: DayCycle | null;
  /**
   * The game's year (M4-01): the day of the year and the season, by the game's calendar; null
   * until the world is restored around the save.
   */
  readonly season: SeasonClock | null;
  /** The colony's journal: the latest absence's summary (M2-06). */
  readonly chronicle: Chronicle;
  /** The colony's stamps (M2-07); null without a colony. */
  readonly progress: MilestoneTracker | null;
  /** The field journal's observations (M2-07b); null without a colony. */
  readonly observations: ObservationLog | null;
  /** The animals and scenes the player has watched (MV-06); null without a colony. */
  readonly sightings: SightingLog | null;
  /** The short missions (MS-22a); null without a colony. */
  readonly missions: MissionLog | null;
  /** The colony's years (M10-10); null without a colony. */
  readonly year: YearBook | null;
}
