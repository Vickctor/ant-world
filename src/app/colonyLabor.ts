import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { APHID_BALANCE } from '@content/balance/aphids';
import { AWAY_BALANCE } from '@content/balance/away';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_WANDER } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NAVIGATION } from '@content/balance/navigation';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { Locomotion } from '@domain/agents/Locomotion';
import { RouteFollower } from '@domain/agents/RouteFollower';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { Rng } from '@domain/core/Rng';
import { AgentLabor } from '@domain/labor/AgentLabor';
import { AntAgents } from '@domain/labor/AntAgents';
import { AphidPrey } from '@domain/labor/AphidPrey';
import type { LaborPlaces } from '@domain/labor/brain/LaborPlaces';
import { Pantry } from '@domain/labor/brain/Pantry';
import { ColonyLabor, type SavedLabor } from '@domain/labor/ColonyLabor';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { LaborActivities } from '@domain/labor/LaborActivities';
import { LaborAllocator } from '@domain/labor/LaborAllocator';
import { LaborPlanSystem, NpcSystem, type Pacer } from '@domain/labor/LaborSystems';
import { NpcBrain } from '@domain/labor/NpcBrain';
import { Shelter } from '@domain/labor/Shelter';
import { TendingSwitch } from '@domain/labor/TendingSwitch';
import { TripStats } from '@domain/labor/TripStats';
import type { WeatherPace } from '@domain/labor/WeatherPace';
import type { WorkShares } from '@domain/labor/WorkShares';
import { ColonyWorldOps, foodNatures, type WorldOps } from '@domain/labor/WorldOps';
import { Occupancy } from '@domain/nav/Occupancy';
import type { Pathfinder } from '@domain/nav/Pathfinder';
import { DigPlan } from '@domain/nest/DigPlan';
import type { NestDigging } from '@domain/nest/NestDigging';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { FoodTasting } from '@domain/progress/MilestoneTracker';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { NestBlueprint } from '@domain/soil/NestBlueprint';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { AphidColonies } from '@domain/world/AphidColony';
import { EntranceMound } from '@domain/world/EntranceMound';
import type { GardenGround } from '@domain/world/GardenGround';
import type { MarkRegistry } from '@domain/world/MarkRegistry';
import type { NestZones } from '@domain/world/NestZones';
import type { PlantNav } from '@domain/world/PlantNav';
import { REGION_NEST } from '@domain/world/Region';
import type { SurfaceFood } from '@domain/world/SurfaceFood';
import type { SurfaceNav } from '@domain/world/SurfaceNav';
import type { Zone } from '@domain/world/Zone';
import { type AwayLabor, type AwayLaborInput, createAwayLabor } from './awayLabor';
import { brainContext } from './brainContext';
import { gardenAphidMove } from './gardenAphidMove';
import { farPlaces, joinGraphs, type LaborGraphs, seatsOf } from './laborGraphs';
import { colonyPlaces, type GrowingPlaces } from './laborPlaces';
import { ZoneGrowth } from './ZoneGrowth';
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
  /** The player's marked digging (M3-01), and the soil's materials it digs. */
  readonly digging: NestDigging;
  readonly materials: SoilMaterialTable;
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
  /** The ants (every NPC period) and the demand planner (every second). */
  readonly systems: readonly SimSystem[];
}

/**
 * The colony's work (M1-06, ADR-0024): the navigation graphs joined into one world
 * (`joinGraphs`), the places the ants go to (`colonyPlaces`), and the labour that walks them,
 * put back from the save when there is one. Ants a save does not know start resting in the
 * chambers and decide on their first tick.
 */
export function createColonyLabor(input: ColonyLaborInput): ColonyWork {
  const { ground, colony, food, snapshots } = input;
  const world = joinGraphs(ground, input.blueprint, input.nest);
  const places = {
    ...colonyPlaces(input, world.nest, world.surface, world.plantPlaces),
    far: farPlaces(world, ground),
  };
  const labor = laborState(input, world);
  const planner = demandPlanner(input);
  const allocator = laborAllocator(input);
  const mound = new EntranceMound(ground.terrain, ground.blueprint.entrance, MOUND);
  const ops = worldOps(input, mound);
  const dig = digPlan(input, world.nest);
  const growth = input.nestZones
    ? new ZoneGrowth(input.nestZones, places, world.nest, input.nest)
    : null;
  const brain = colonyBrain(input, world, labor, { planner, places, allocator, ops, dig });
  // The live and the time-away labour see a decision note's shift alike (M2-06b).
  const directives = new DirectiveLens(NOTES_BALANCE.shift);
  const placeNew = newcomerPlacer(input, labor, brain, places);
  const { agents } = labor;
  if (input.saved) {
    labor.restore(input.saved, placeNew);
    // The nurses' care is not saved: count it from the restored work, as the tick before the
    // save left it, so the first step's rules see the colony as the saved game did (M2-09).
    brain.census(colony);
  } else for (let i = 0; i < agents.count; i++) placeNew(i);

  const live = new AgentLabor({
    ...{ labor, brain, nest: world.nest, paths: world.paths, planner, placeNew },
    sink: snapshots,
    ground: world.surface,
    avoidCost: DIRECTIVES_BALANCE.marks.avoidStepCost,
    layShowMs: BROOD_BALANCE.layShowMs,
  });
  live.writeSnapshot(0, 0, colony.corpses);
  live.writeSnapshot(0, 0, colony.corpses);
  return {
    labor,
    live,
    ...{ paths: world.paths, surface: world.surface, far: places.far },
    activities: new LaborActivities(labor, live, food, input.nest, input.zones, world.far?.region),
    plants: world.plants,
    tending: new TendingSwitch(agents),
    tally: ops.tally,
    away: awayLabor(
      input,
      { labor, allocator, planner, ops, brain, places, live, directives, dig: awayDig(input, dig) },
      world,
    ),
    aphidSeats: world.plants.map((nav) => seatsOf(nav.stem)),
    dig,
    mound,
    systems: [npcSystem(input, live, directives), new LaborPlanSystem(labor, planner, dig, growth)],
  };
}

/** The walking ants' system: what keeps them in, their pace and the notes' shifts. */
function npcSystem(input: ColonyLaborInput, live: AgentLabor, directives: DirectiveLens) {
  const weather = input.weather ?? null;
  const shelter = new Shelter(WEATHER_BALANCE.shelter, directives, weather);
  return new NpcSystem(live, brainContext(input), shelter, input.pacer, directives, weather);
}

/** The ants' slots, their movement on the joined graphs, the jobs and the trip times. */
function laborState(input: ColonyLaborInput, world: LaborGraphs): ColonyLabor {
  const agents = new AntAgents(input.colony, input.capacity);
  const { graphs, paths, fine } = world;
  const { crowd, lookaheadCells } = NAVIGATION;
  const occupancy = new Occupancy(
    graphs.map((graph) => graph.cellCount),
    crowd.cellCapacity,
  );
  const moves = new Locomotion(agents.count, graphs, occupancy, agents.capacity);
  const crowding = { occupancy, patienceMs: crowd.patienceMs };
  const route = new RouteFollower(moves, paths, lookaheadCells, crowding, fine);
  const saved = input.saved;
  return new ColonyLabor({
    ...{ agents, moves, route, fine },
    jobs: new JobBoard(saved?.jobs ?? [], saved?.nextJobId ?? 1),
    trips: new TripStats(LABOR_BALANCE.tripWeight, saved?.trips ?? null),
  });
}

/** The time-away labour on the colony's own jobs, trip parts and world operations (M2-05). */
function awayLabor(
  input: ColonyLaborInput,
  shared: Pick<
    AwayLaborInput,
    'labor' | 'allocator' | 'planner' | 'ops' | 'brain' | 'places' | 'live' | 'directives' | 'dig'
  >,
  world: LaborGraphs,
): AwayLabor {
  return createAwayLabor({
    ...shared,
    surface: world.surface,
    garden: input.ground.blueprint,
    areas: input.ground.areas,
    pacer: input.pacer ?? null,
    weather: input.weather ?? null,
    rng: input.rng,
    aphidMove: gardenAphidMove(),
    chambers: input.rooms?.brood ?? null,
  });
}

/** The front the diggers dig while away, and the nest's ways to it (M3-03). */
function awayDig(input: ColonyLaborInput, site: DigPlan): AwayLaborInput['dig'] {
  const { sx, sy, voxelMm } = input.nest;
  const entranceX = input.blueprint.entranceXVoxel;
  return { site, ways: { sx, sy, voxelMm, entranceX, detour: AWAY_BALANCE.trips.detour } };
}

/** What the colony wants of the garden's work. */
function demandPlanner(input: ColonyLaborInput): DemandPlanner {
  const { blueprint } = input.ground;
  return new DemandPlanner(
    foodNatures(FOOD_BALANCE.kinds),
    LABOR_BALANCE,
    APHID_BALANCE,
    blueprint.plants,
    blueprint.midden,
    input.rooms?.store ?? null,
    new AphidPrey(input.needs, APHID_BALANCE.prey),
  );
}

/** Who works where (shared by the walking ants and the time-away labour, M2-05). */
function laborAllocator(input: ColonyLaborInput): LaborAllocator {
  const { ground } = input;
  return new LaborAllocator(
    input.species,
    input.needs,
    LABOR_BALANCE,
    { x: ground.blueprint.entrance.x, z: ground.blueprint.entrance.z },
    ground.blueprint.plants,
    ground.blueprint.midden,
  );
}

/** How the mound around the entrance grows (M3-01b). */
const MOUND = LABOR_BALANCE.dig.mound;

/** The one gate the colony's work changes the world through, live and away. */
function worldOps(input: ColonyLaborInput, mound: EntranceMound): ColonyWorldOps {
  const { colony } = input;
  return new ColonyWorldOps(
    input.food,
    input.aphids,
    colony.stores,
    colony.waste,
    foodNatures(FOOD_BALANCE.kinds),
    colony.corpses,
    input.tasting ?? null,
    {
      grid: input.nest,
      materials: input.materials,
      digging: input.digging,
      pelletsPerVoxel: PELLETS_PER_VOXEL,
      mound,
    },
    input.rooms?.store ?? null,
    colony.treasury,
  );
}

/**
 * How many 1 mm pellets a voxel holds (M3-01), and the share of the voxel each carries out
 * (mm³): so the mound gets the very soil the nest lost.
 */
const PELLETS_PER_VOXEL = Math.max(
  1,
  Math.round(NEST_SLICE.voxelMm ** 3 / ((Math.PI / 6) * LABOR_BALANCE.dig.pelletMm ** 3)),
);
export const PELLET_MM3 = NEST_SLICE.voxelMm ** 3 / PELLETS_PER_VOXEL;

/** Where the diggers dig next: the front of the first marked place (M3-01). */
function digPlan(input: ColonyLaborInput, floor: LaborGraphs['nest']): DigPlan {
  return new DigPlan({
    grid: input.nest,
    materials: input.materials,
    digging: input.digging,
    shape: {
      chamberDepthVoxels: NEST_SLICE.chamberDepthVoxels,
      tunnelDepthVoxels: NEST_SLICE.tunnelDepthVoxels,
      tunnelRadiusVoxels: DIG_TUNNEL_RADIUS_VOXELS,
    },
    floor,
    zones: input.nestZones ?? null,
  });
}

/** How wide the way the diggers open to a mark away from every hollow is (voxels). */
const DIG_TUNNEL_RADIUS_VOXELS = 1.5;

/** The ants' minds, acting on the colony's world. */
function colonyBrain(
  input: ColonyLaborInput,
  world: LaborGraphs,
  labor: ColonyLabor,
  shared: {
    readonly planner: DemandPlanner;
    readonly places: LaborPlaces & GrowingPlaces;
    readonly allocator: LaborAllocator;
    readonly ops: WorldOps;
    readonly dig: DigPlan;
  },
): NpcBrain {
  const { agents, moves, route } = labor;
  const rooms = input.rooms ?? null;
  return new NpcBrain({
    agents,
    moves,
    route,
    allocator: shared.allocator,
    planner: shared.planner,
    jobs: labor.jobs,
    trips: labor.trips,
    ops: shared.ops,
    places: shared.places,
    pantry: rooms ? new Pantry(rooms.store, input.colony.stores, shared.places.pantries) : null,
    chambers: rooms?.brood ?? null,
    surface: world.surface,
    areas: input.ground.areas,
    balance: {
      ...LABOR_BALANCE,
      nurse: { ...LABOR_BALANCE.nurse, carry: BROOD_BALANCE.carry },
      workerPauseMs: COLONY_WANDER.worker.pauseMs,
      dozeMs: DAY_BALANCE.dozeMs,
      queenPauseMs: COLONY_WANDER.queen.pauseMs,
      hunt: HUNT_BALANCE,
      preyRadiusMm: PREY_BALANCE.bodyRadiusMm,
    },
    rng: input.rng,
    aphidMove: gardenAphidMove(),
    dig: { site: shared.dig, pelletMm3: PELLET_MM3, entrance: input.ground.blueprint.entrance },
  });
}

/**
 * Puts a new ant's slot in the world: resting on a chamber floor (the queen in hers, a
 * hatchling by the brood), facing any way, at its own pace.
 */
function newcomerPlacer(
  input: ColonyLaborInput,
  labor: ColonyLabor,
  brain: NpcBrain,
  places: LaborPlaces,
): (i: number) => void {
  const { agents, moves } = labor;
  const rng: Rng = input.rng;
  const startCount = agents.count;
  return (i: number) => {
    const spots = agents.caste(i) === 'queen' || i >= startCount ? places.queen : places.home;
    moves.place(i, REGION_NEST, spots[rng.int(spots.length)] ?? 0, rng.float() * Math.PI * 2);
    const pace =
      agents.caste(i) === 'queen'
        ? COLONY_WANDER.queen.speedMmPerS
        : COLONY_WANDER.worker.speedMmPerS;
    moves.speed[i] = pace[0] + (pace[1] - pace[0]) * rng.float();
    brain.start(i);
  };
}
