import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { Rng } from '@domain/core/Rng';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import type { ColonyLabor, SavedLabor } from '@domain/labor/ColonyLabor';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import type { LaborActivities } from '@domain/labor/LaborActivities';
import type { Pacer } from '@domain/labor/LaborSystems';
import type { farPlaces } from '@domain/labor/places/laborGraphs';
import type { TendingSwitch } from '@domain/labor/TendingSwitch';
import type { WeatherPace } from '@domain/labor/WeatherPace';
import type { WorkShares } from '@domain/labor/WorkShares';
import type { ColonyWorldOps } from '@domain/labor/WorldOps';
import type { Pathfinder } from '@domain/nav/Pathfinder';
import type { DigPlan } from '@domain/nest/DigPlan';
import type { NestDigging } from '@domain/nest/NestDigging';
import type { NestDoors } from '@domain/nest/NestDoors';
import type { PlayerWalk } from '@domain/player/PlayerWalk';
import type { FoodTasting } from '@domain/progress/MilestoneTracker';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { NestBlueprint } from '@domain/soil/NestBlueprint';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { BuildSites } from '@domain/works/BuildSite';
import type { DepotStoreParts } from '@domain/works/DepotStore';
import type { AphidColonies } from '@domain/world/AphidColony';
import type { EntranceMound } from '@domain/world/EntranceMound';
import type { ForageGrounds } from '@domain/world/ForageGrounds';
import type { GardenGround } from '@domain/world/GardenGround';
import type { MarkRegistry } from '@domain/world/MarkRegistry';
import type { NestZones } from '@domain/world/NestZones';
import type { PlantNav } from '@domain/world/PlantNav';
import type { SurfaceFood } from '@domain/world/SurfaceFood';
import type { SurfaceNav } from '@domain/world/SurfaceNav';
import type { Zone } from '@domain/world/Zone';
import type { AwayLabor } from './awayLabor';
import type { ChamberRooms } from './zoneFollowers';

export interface ColonyLaborInput {
  readonly ground: GardenGround;
  readonly blueprint: NestBlueprint;
  readonly nest: VoxelGrid;
  readonly colony: Colony;
  readonly zones: readonly Zone[];
  /** The zones as they grow (M3-02): a dug chamber's floor joins the places; none in tests. */
  readonly nestZones?: NestZones | null;
  /** How much the chambers hold (M3-02c); none in tests: no limit. */
  readonly rooms?: ChamberRooms | null;
  readonly food: SurfaceFood;
  /** The aphids on the garden's plants (M1-07). */
  readonly aphids: AphidColonies;
  readonly species: SpeciesProfile;
  readonly needs: NeedsEvaluator;
  readonly seed: number;
  /** The game's saved `npc` stream: every choice the ants make draws from it. */
  readonly rng: Rng;
  /** The work as saved; null in a new game or a save from before M1-06. */
  readonly saved: SavedLabor | null;
  readonly snapshots: SnapshotBuffer;
  /** The player's split of the outside work and marks on the garden (M1-08). */
  readonly shares: WorkShares;
  readonly marks: MarkRegistry;
  readonly grounds?: ForageGrounds | null;
  /** The player's marked digging (M3-01), and the soil's materials it digs. */
  readonly digging: NestDigging;
  readonly materials: SoilMaterialTable;
  /** What the diggers build in the garden (M8-02); none in tests. */
  readonly works?: BuildSites | null;
  /** The depots among it (M8-03), and the garden's time their food keeps by; none in tests. */
  readonly depots?: Pick<DepotStoreParts, 'works' | 'clock'> | null;
  /** The nest's ways out (M8-04); none in tests: the entrance alone. */
  readonly doors?: NestDoors | null;
  /** Slots for the colony's ants: room to grow as workers hatch (M2-01). */
  readonly capacity: number;
  /** How fast the hungry or thirsty ants walk (M2-03); without one, as ever. */
  readonly pacer?: Pacer | null;
  /** How the snow and the cold slow the ants and keep them in (M4-01b, M4-02); none in tests. */
  readonly weather?: WeatherPace | null;
  /** The field journal's note of the foods tasted (M2-07); without one, none is noted. */
  readonly tasting?: FoodTasting | null;
}

/** The colony at work, and the graphs it walks on. */
export interface ColonyWork {
  readonly labor: ColonyLabor;
  readonly planner: DemandPlanner;
  readonly live: AgentLabor;
  readonly paths: Pathfinder;
  readonly surface: SurfaceNav;
  /** The 20 m forest's coarse cells beyond the fine one (M7-02c2); null without. */
  readonly far: ReturnType<typeof farPlaces>;
  readonly activities: LaborActivities;
  /** The garden's plants the ants climb, by their index in the blueprint (M1-07). */
  readonly plants: readonly PlantNav[];
  /** How many ants tend each plant's aphids now: the walking ants, or the time-away labour. */
  readonly tending: TendingSwitch;
  /** The work while the colony is away (M2-05): the labour that stands in for the ants. */
  readonly away: AwayLabor;
  /** What the work brought in and carried out (not saved; the calibration's measure). */
  readonly tally: ColonyWorldOps['tally'];
  /** Where the aphids sit on each plant, for the view (`AphidColonyInfo.seats`). */
  readonly aphidSeats: readonly Float32Array[];
  /** Where the diggers dig next (M3-01). */
  readonly dig: DigPlan;
  /** The mound the soil carried out raises (M3-01b). */
  readonly mound: EntranceMound;
  /** Where the player's ant may walk (M9-02). */
  readonly walk: PlayerWalk;
  /** The ants (every NPC period) and the demand planner (every second). */
  readonly systems: readonly SimSystem[];
}
