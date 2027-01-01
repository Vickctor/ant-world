import type { ChambersInfo } from '@application/chamberInfo';
import type { CameraController } from '@application/controllers/CameraController';
import type { ChamberController } from '@application/controllers/ChamberController';
import type { ColonyController } from '@application/controllers/ColonyController';
import type { DigController } from '@application/controllers/DigController';
import type { GuardController } from '@application/controllers/GuardController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { SquadController } from '@application/controllers/SquadController';
import type { TrailController } from '@application/controllers/TrailController';
import type { ViewController } from '@application/controllers/ViewController';
import type { WorksController } from '@application/controllers/WorksController';
import type { DiggingInfo } from '@application/diggingInfo';
import type { EntranceInfo } from '@application/entranceInfo';
import type { TrailsInfo } from '@application/gardenInfo';
import type { MoundInfo } from '@application/moundInfo';
import type { QualityTier } from '@application/ports/SettingsStore';
import type {
  AphidsInfo,
  BroodInfo,
  DayInfo,
  FoodInfo,
  MarksInfo,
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
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import type { Zone } from '@domain/world/Zone';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { AntRideSources } from './AntRide';
import type { RoamerSources } from './animal/RoamerLayer';
import type { BeastSources } from './beast/BeastLayer';
import type { BirdSources } from './bird/BirdLayer';
import type { PaceSources } from './DrawPace';
import type { FeedbackFeed } from './FeedbackFeed';
import type { FlightSources } from './flight/SwarmView';
import type { GroundCardControllers } from './GroundCards';
import type { PreySources } from './sceneSources';
import type { Surfaces } from './surfacesInTime';
import type { SightingBook } from './watch/SightingWatcher';

/** What the 3D view reads and steers (`gameView`): the port's answers and the controllers. */
export interface GameViewInput {
  readonly ground: GardenGround;
  /** What the scene is built from, already on its way when the view is made. */
  readonly surfaces: Promise<Surfaces>;
  /** The nest slice's soil; read-only here, re-meshed where the model changed it. */
  readonly nest: VoxelGrid;
  /** The ants' poses, written by the simulation. */
  readonly ants: SnapshotBuffer;
  /** The garden's living insects and the picked one (MS-08). */
  readonly prey: PreySources;
  /** How far between the last two snapshots to draw them now. */
  readonly antBlend: () => number;
  /** The garden's food (a cached port query): the scene asks for it a few times a second. */
  readonly food: () => FoodInfo | null;
  /** How lately ants walked the ground (MS-04). */
  readonly sight?: () => SightInfo | null;
  /** The garden's aphids (M1-07), asked for as often as the food. */
  readonly aphids: () => AphidsInfo | null;
  /** The player's marks on the garden (M1-08), asked for as often as the food. */
  readonly marks: () => MarksInfo | null;
  /** The weather and the soil's moisture (M1-09), asked for as often as the food. */
  readonly weather: () => WeatherInfo | null;
  readonly moisture: () => MoistureInfo | null;
  /** The garden's year (M4-01b): the season's colours, frost and light. */
  readonly season?: () => SeasonInfo | null;
  /** The web across the ants' way (M7-06). */
  readonly web?: (() => WebInfo | null) | undefined;
  /** The bird on the clearing (MV-01). */
  readonly bird?: BirdSources | undefined;
  /** Those that lie in wait for the ants, and the ladybird (MV-04). */
  readonly beasts?: BeastSources | undefined;
  /** The hedgehog or the squirrel passing through (MV-05). */
  readonly roamer?: RoamerSources | undefined;
  /** The winged ants and their flight (M6). */
  readonly flight?: FlightSources | undefined;
  /** The journal's page of the animals watched (MV-06). */
  readonly sightings?: SightingBook | undefined;
  /** The forest's special areas (M7-07). */
  readonly wilds?: (() => readonly WildInfo[]) | undefined;
  /** The colony's waste (M1-10): the midden shows it. */
  readonly waste: () => WasteInfo | null;
  /** The colony's young (M2-01): the brood chamber's piles show them. */
  readonly brood: () => BroodInfo | null;
  /** The chambers and what is put by in them (MR-03): the nest's heaps show it. */
  readonly stores: () => ChambersInfo | null;
  /** The time of day (M1-12): the light, the haze and the dew follow it. */
  readonly day: () => DayInfo | null;
  /** The device's quality tier (M1-12), as it was when the page loaded. */
  readonly quality: QualityTier;
  /** The directives: with a mark tool armed, a click on the garden places a mark. */
  readonly directives: ColonyController;
  /** The squads (MS-05b): a click on food plans one, on a flag or a member commands it. */
  readonly squads: SquadController;
  /** The guard posts (MS-10): armed, a click on the garden marks one. */
  readonly guards: GuardController;
  readonly posts: () => readonly PostInfo[];
  /** The rampart and the depots (M8-03): armed, a click on the garden marks a depot. */
  readonly works: { readonly controller: WorksController; readonly info: () => WorksInfo | null };
  /** The pheromone trails (MS-06): armed, a drag across the garden draws one. */
  readonly drawing: TrailController;
  readonly trails: () => TrailsInfo | null;
  /** The dig tool (M3-01): armed, a drag across the slice's cut face marks a place to dig. */
  readonly dig: DigController;
  /** The player's dig marks, asked for as often as the food (M3-01). */
  readonly digging: () => DiggingInfo | null;
  /** The mound's raised ground (M3-01b). */
  readonly mound?: () => MoundInfo | null;
  /** The nest entrance, filled with soil or open (MS-07). */
  readonly entrance?: () => EntranceInfo | null;
  /** The nest's zones by id, the same array as chambers are dug (M3-02). */
  readonly zones?: readonly Zone[];
  /** The events that get a small light (M5-02). */
  readonly feedback?: FeedbackFeed;
  /** A click on a nest chamber opens its card (M3-02c). */
  readonly chambers?: ChamberController;
  /** A click on food, a dandelion or a forest thing opens its card (M4-02b, M5-02e). */
  readonly cards?: GroundCardControllers;
  /** The size of a mark the tool places (mm), for its preview under the pointer. */
  readonly markRadiusMm: number;
  /** The picked ant: the scene draws its ring and follows it. */
  readonly selection: SelectionController;
  /** The HUD's view switch; the scene's switch is attached to it once the scene is up. */
  readonly views: ViewController;
  /** Called when the scene changes view, so the HUD can follow at once. */
  readonly onViewChange: () => void;
  /** The minimap's camera (M7-02d), attached once the scene is up. */
  readonly camera?: CameraController;
  /** The player in an ant (M9-02). */
  readonly ride: AntRideSources;
  readonly backend: RenderBackend;
  /** Told when the picture is drawn simpler than chosen, because the machine is slow (MR-07). */
  readonly onEase?: (eased: boolean) => void;
  /** Told when the picture is as simple as this tier gets, and still slow (ADR-0150). */
  readonly onStuck?: () => void;
  /** Draws every frame this many times (measuring only, MR-01). */
  readonly repeat?: number;
  /** How often the scene is drawn: the player's setting, and whether the game stands. */
  readonly pace: PaceSources;
}
