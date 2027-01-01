import type { SavedAmbushWatch } from '../ambush/Ambush';
import type { SavedBirdWatch } from '../bird/BirdWatch';
import type { SavedMoisture } from '../climate/Moisture';
import type { SavedWeather } from '../climate/Weather';
import type { Caste } from '../colony/Ant';
import type { SavedLife } from '../colony/AntLife';
import type { SavedBrood } from '../colony/Brood';
import type { SavedRecord } from '../colony/ColonyRecord';
import type { CorpseData } from '../colony/Corpses';
import type { DepartedAnt } from '../colony/Departed';
import type { SavedHardship } from '../colony/Hardship';
import type { RationLevel } from '../colony/Rationing';
import type { SavedRearing } from '../colony/Rearing';
import type { MaterialAmounts } from '../colony/Treasury';
import type { WasteAmounts } from '../colony/Waste';
import type { RuleData } from '../colonyRules/ColonyRules';
import type { RngState } from '../core/Rng';
import type { SavedRescue } from '../entrance/BroodRescue';
import type { SavedSeal } from '../entrance/EntranceSeal';
import type { SavedFlight } from '../flight/NuptialFlight';
import type { SavedGrowth } from '../growth/GrowthLevels';
import type { GuardData } from '../guard/Guards';
import type { SavedChronicle } from '../journal/Chronicle';
import type { SavedLabor } from '../labor/ColonyLabor';
import type { ShareTable } from '../labor/WorkShares';
import type { SavedLadybirdWatch } from '../ladybird/LadybirdWatch';
import type { SavedMissions } from '../missions/MissionLog';
import type { SavedDigging } from '../nest/NestDigging';
import type { SavedShift } from '../notes/TemporaryDirectives';
import type { SavedPrey } from '../prey/PreyHerd';
import type { SavedStamps } from '../progress/MilestoneTracker';
import type { SavedObservations } from '../progress/ObservationLog';
import type { SavedSightings } from '../progress/SightingLog';
import type { SavedProjects } from '../projects/ColonyProjects';
import type { SoilMaterialId } from '../soil/SoilMaterial';
import type { SquadData } from '../squad/Squad';
import type { HurtAnt } from '../squad/Squads';
import type { SavedStory } from '../story/Story';
import type { SavedDay } from '../time/DayCycle';
import type { GamePhase } from '../time/GamePhase';
import type { SavedSeason } from '../time/SeasonClock';
import type { TrailData } from '../trail/Trail';
import type { SavedWebWatch } from '../web/WebWatch';
import type { SavedWild } from '../wilds/Wilds';
import type { SavedWorks } from '../works/Earthworks';
import type { SavedAphids } from '../world/AphidColony';
import type { FoodItemData } from '../world/FoodItem';
import type { SavedGrounds } from '../world/ForageGrounds';
import type { SavedSight } from '../world/GardenSight';
import type { SavedMarks } from '../world/MarkRegistry';
import type { SavedChamberPlan, SavedZone } from '../world/NestZones';
import type { SavedRaise } from '../world/SurfaceRaise';
import type { SavedYear } from '../year/YearBook';
import type { GameConfig } from './GameConfig';
import type { SystemTiming } from './SystemScheduler';

/**
 * The schema version this build writes. Older saves are migrated up to it, newer ones are
 * refused (ADR-0018). Raising it needs a migration and a golden save of the old version
 * (`tests/golden-saves`).
 */
export const SAVE_SCHEMA_VERSION = 84;

/**
 * The whole model as plain data: what `serialize` writes and `hydrate` reads. Typed arrays
 * stay typed arrays, so IndexedDB stores them raw. The envelope (format, version, checksum)
 * belongs to the codec, not to the model.
 */
export interface SaveGame {
  readonly config: GameConfig;
  readonly time: SavedTime;
  /** Every random stream that has been used, by name. */
  readonly rng: Readonly<Record<string, RngState>>;
  /** When each system last ran, by system id. */
  readonly systems: Readonly<Record<string, SystemTiming>>;
  readonly world: SavedWorld;
  /**
   * The player's directives (M1-08, schema 7); null without a colony, or in older saves,
   * which get the even split.
   */
  readonly directives: SavedDirectives | null;
  /** The latest absence's summary (schema 15, M2-06), the colony's story and days (schema 19). */
  readonly chronicle: SavedChronicle;
  /**
   * The colony's progress (schema 17, M2-07): its stamps and (schema 18, M2-07b) its
   * observations; null without a colony.
   */
  readonly progress: SavedProgress | null;
}

export interface SavedProgress {
  /** The field journal's stamps. */
  readonly stamps: SavedStamps;
  /** The field journal's observations (schema 18). */
  readonly observations: SavedObservations;
  /** The animals and scenes watched (schema 80, MV-06). */
  readonly sightings: SavedSightings;
  /** The short missions and the upgrade points (schema 35, MS-22a). */
  readonly missions: SavedMissions;
  /** The colony's years (schema 68, M10-10). */
  readonly year: SavedYear | null;
}

export interface SavedDirectives {
  /** The ratio of the workers by kind that newcomers follow (percent before schema 29). */
  readonly workShares: ShareTable;
  /** The workers assigned to each kind (schema 29, MS-01b); null until they are counted. */
  readonly crew: ShareTable | null;
  /** A decision note's shift while it lasts (schema 16, M2-06b). */
  readonly shift: SavedShift | null;
  /** Until when the player's alarm keeps everyone in (schema 34, MS-11); null: no alarm. */
  readonly alarm: number | null;
  /** The nest entrance, open or sealed (schema 39, MS-07; its upgrade's flags schema 40). */
  readonly seal: SavedSeal;
  /** The young carried down to safety while it lasts (schema 40, MS-07b); null: no rescue. */
  readonly rescue: SavedRescue | null;
  /** The player's „if … then …” rules (schema 69, M10-11). */
  readonly rules: readonly RuleData[];
  /** The player's squads (schema 31, MS-05b; one rally in schema 30). */
  readonly squads: readonly SquadData[];
  /** The ants hurt in a hunt, resting in the nest (schema 33, MS-09). */
  readonly hurt: readonly HurtAnt[];
  /** The player's pheromone trails (schema 37, MS-06). */
  readonly trails: readonly TrailData[];
  /** The guard posts and their guards (schema 38, MS-10). */
  readonly guard: GuardData;
  /** The tenders may take aphids home as protein (schema 52, M5-02h). */
  /** The plants whose aphids may be eaten (schema 65, M10-05). */
  readonly aphidEating: readonly number[];
}

export interface SavedTime {
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  /** The game's wall time at the last step; the absence is measured from here. */
  readonly wallMs: number;
  /** The garden's time (M1-05, schema 4): the wall time, or ahead of it after debugging. */
  readonly worldMs: number;
  readonly phase: GamePhase;
  readonly bioScaleOverride: number | null;
  /** Debug world accelerator (schema 4). */
  readonly worldScaleOverride: number | null;
  /**
   * The loop's time credited but not stepped yet when the game was saved (M2-02b, schema 13;
   * less than a step): a loaded game takes its next step when the saved one would have.
   */
  readonly pendingMs: number;
}

export interface SavedWorld {
  /** The nest slice's soil; the measurement scene has one, the game from M1-01. */
  readonly nest: SavedVoxelGrid | null;
  /** The colony's ants (M1-02, schema 2); null in older saves, which get the starting colony. */
  readonly colony: SavedColony | null;
  /** The garden's food (M1-05, schema 4); null without a garden, or in older saves. */
  readonly food: SavedFood | null;
  /**
   * The colony's work: where every ant is and what it does, the jobs, the trip times (M1-06,
   * schema 5); null without a colony, or in older saves, whose ants are placed anew.
   */
  readonly labor: SavedLabor | null;
  /**
   * The aphids on the garden's plants (M1-07, schema 6); null without a garden, or in older
   * saves, whose plants get a new colony each.
   */
  readonly aphids: readonly SavedAphids[] | null;
  /**
   * The player's marks on the garden (M1-08, schema 7); null without a garden, or in older
   * saves, which have none.
   */
  readonly marks: SavedMarks | null;
  /** The foraging grounds (MJ-01, schema 70); null without a garden. */
  readonly grounds: SavedGrounds | null;
  /**
   * The player's marked digging, the voxels begun and the soil carried out (M3-01, schema
   * 25); null without a colony. Older saves have none begun and no mound.
   */
  readonly digging: SavedDigging | null;
  /**
   * The garden's ground raised by the mound (M3-01b, schema 26); null in older saves, whose
   * ground starts at the blueprint's.
   */
  readonly mound: SavedRaise | null;
  /**
   * The chambers the colony dug where the player marked them (M3-02, schema 27), after the
   * starting nest's; null without a colony. Older saves have none.
   */
  readonly zones: readonly SavedZone[] | null;
  /** What the player changed on the nest's chambers, dug or starting (M8-25b, schema 81). */
  readonly chamberPlans: readonly SavedChamberPlan[];
  /**
   * The garden's weather (M1-09, schema 8); null without a garden, or in older saves, whose
   * weather starts afresh.
   */
  readonly weather: SavedWeather | null;
  /**
   * The soil's moisture (M1-09, schema 8); null without a garden, or in older saves, whose
   * soil starts at the balance's moisture.
   */
  readonly moisture: SavedMoisture | null;
  /**
   * The player's day setting and the debug hold (M1-12, schema 10); null without a garden, or
   * in older saves, whose ants follow the day.
   */
  readonly day: SavedDay | null;
  /** The storyteller's memory (M5-03a, schema 57); null without a garden, or in older saves. */
  readonly story: SavedStory | null;
  /** The winged ants and the flights (M6, schema 84); null without a garden, or in older saves. */
  readonly flight: SavedFlight | null;
  /** The web spider (M7-06, schema 59); null without a garden, or in older saves. */
  readonly webs: SavedWebWatch | null;
  /** The forest's special areas (M7-07, schema 60); null without a garden, or in older saves. */
  readonly wilds: readonly SavedWild[] | null;
  /** The birds' visits (MV-02, schema 77); null without a garden, or in older saves. */
  readonly birds: SavedBirdWatch | null;
  /** Those that lie in wait, and the ladybirds (MV-04, schema 78); null as above. */
  readonly ambushes: SavedAmbushWatch | null;
  readonly ladybirds: SavedLadybirdWatch | null;
  /** The rampart and the depots (M8-03, schema 73); null without a colony, or in older saves. */
  readonly works: SavedWorks | null;
  /** The debug panel's date shift (M4-01, schema 43); null without a garden. */
  readonly season: SavedSeason | null;
  /**
   * The garden's living insects (MS-08, schema 32; their shape after a hunt since 33); null without a garden, or in older saves,
   * which get those that would be about by now.
   */
  readonly prey: SavedPrey | null;
  /** What the colony has seen of the garden (schema 36, MS-04); null: all of it. */
  readonly sight: SavedSight | null;
}

export interface SavedFood {
  /** The last time slot drawn; null before the first. */
  readonly lastSlot: number | null;
  readonly items: readonly FoodItemData[];
}

export interface SavedColony {
  /** The id the next new ant gets; ids are never reused. */
  readonly nextAntId: number;
  readonly ants: readonly SavedAnt[];
  /**
   * The food stores in mg (M1-04, schema 3); null in a schema 2 colony, which gets the
   * starting reserve when the game loads it.
   */
  readonly stores: SavedStores | null;
  /**
   * The waste in the nest and on the midden (mg; M1-10, schema 9); null in an older save,
   * which starts clean.
   */
  readonly waste: WasteAmounts | null;
  /**
   * The young in cohorts and the queen's laying credit (M2-01, schema 11); null in an older
   * save, which starts without brood. From schema 12 (M2-02) each cohort's chamber and the
   * chamber each stage belongs in.
   */
  readonly brood: SavedBrood | null;
  /**
   * Hunger and thirst behind the colony, its dead, and the ants the player knew that are gone
   * (M2-03, schema 14); an older save starts without any.
   */
  readonly hardship: SavedHardship;
  readonly corpses: readonly CorpseData[];
  readonly departed: readonly DepartedAnt[];
  /** The most workers and how many hatched (schema 15, M2-06). */
  readonly record: SavedRecord;
  /** Its upgrades, made and under way (schema 23, M2-08). */
  readonly projects: SavedProjects;
  /** The forest's rare materials in its treasury (mg; schema 53, M5-05a). */
  readonly treasury: MaterialAmounts;
  /** The player's direction for its young (schema 55, M8-01a; soldiers schema 56, M8-01b). */
  readonly rearing: SavedRearing;
  /** Its growth levels (schema 71, MJ-02). */
  readonly growth: SavedGrowth;
  /** How sparingly it eats and the winter chamber picked (schema 62, M10-02). */
  readonly ration: RationLevel;
  readonly winterChoice: number | null;
  /** Those at the mould keep to themselves (schema 63, M10-03). */
  readonly quarantine: boolean;
  /** The new queen being raised (M10-08, schema 67). */
  readonly succession: { readonly progress: number; readonly chamber: number } | null;
}

/** The stores in mg; `water` is null in a save from before M1-09 (schema 8), which gets the
 * starting reserve of water when the game loads it. */
export interface SavedStores {
  readonly sugar: number;
  readonly protein: number;
  readonly water: number | null;
}

export interface SavedAnt {
  readonly id: number;
  readonly caste: Caste;
  readonly name: string;
  /** Biological time of hatching (ms); negative for ants older than the game. */
  readonly bornAt: number;
  /** The queen's chamber (Zone.id); null for every other caste. */
  readonly chamber: number | null;
  /**
   * What it has done, whether the player knows it, and whether it is leaving for good (M2-03,
   * schema 14); an older ant starts its story then.
   */
  readonly life: SavedLife;
  readonly familiar: boolean;
  readonly leaving: boolean;
  /** One of the player's favourites (M2-07d, schema 20). */
  readonly favourite: boolean;
  /** How much it carries, 1 for the usual size (schema 23, M2-08). */
  readonly size: number;
  /** A big worker raised as a soldier (schema 56, M8-01b). */
  readonly soldier: boolean;
  /** The queen's condition, 0 … 1 (schema 14); null for every other caste. */
  readonly condition: number | null;
}

export interface SavedVoxelGrid {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly voxelMm: number;
  readonly outside: SoilMaterialId;
  /** One material id per cell, x fastest. Material ids are part of the save format. */
  readonly materials: Uint8Array;
}
