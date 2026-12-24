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
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { Locomotion } from '@domain/agents/Locomotion';
import { RouteFollower } from '@domain/agents/RouteFollower';
import type { Rng } from '@domain/core/Rng';
import { AgentLabor } from '@domain/labor/AgentLabor';
import { AntAgents } from '@domain/labor/AntAgents';
import { AphidPrey } from '@domain/labor/AphidPrey';
import type { LaborPlaces } from '@domain/labor/brain/LaborPlaces';
import { Pantry } from '@domain/labor/brain/Pantry';
import { ColonyLabor } from '@domain/labor/ColonyLabor';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { LaborActivities } from '@domain/labor/LaborActivities';
import { LaborAllocator } from '@domain/labor/LaborAllocator';
import { type BuildWork, LaborPlanSystem } from '@domain/labor/LaborSystems';
import { NpcBrain } from '@domain/labor/NpcBrain';
import { farPlaces, joinGraphs, type LaborGraphs, seatsOf } from '@domain/labor/places/laborGraphs';
import { colonyPlaces, type GrowingPlaces } from '@domain/labor/places/laborPlaces';
import { ZoneGrowth } from '@domain/labor/places/ZoneGrowth';
import { TendingSwitch } from '@domain/labor/TendingSwitch';
import { TripStats } from '@domain/labor/TripStats';
import { ColonyWorldOps, foodNatures, type WorldOps } from '@domain/labor/WorldOps';
import { Occupancy } from '@domain/nav/Occupancy';
import { DigPlan } from '@domain/nest/DigPlan';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import { DepotStore } from '@domain/works/DepotStore';
import { EntranceMound } from '@domain/world/EntranceMound';
import { REGION_NEST } from '@domain/world/Region';
import { type AwayLabor, type AwayLaborInput, createAwayLabor } from './awayLabor';
import type { ColonyLaborInput, ColonyWork } from './colonyWork';
import { gardenAphidMove, gardenEggMove } from './gardenAphidMove';
import { walkingSystems } from './walkingSystems';

/**
 * The colony's work (M1-06, ADR-0024): the navigation graphs joined into one world
 * (`joinGraphs`), the places the ants go to (`colonyPlaces`), and the labour that walks them,
 * put back from the save when there is one. Ants a save does not know start resting in the
 * chambers and decide on their first tick.
 */
export function createColonyLabor(input: ColonyLaborInput): ColonyWork {
  const { ground } = input;
  const world = joinGraphs(ground, input.blueprint, input.nest, input.doors);
  const places = {
    ...colonyPlaces(input, world.nest, world.surface, world.plantPlaces),
    far: farPlaces(world, ground),
  };
  const labor = laborState(input, world);
  const planner = demandPlanner(input);
  const allocator = laborAllocator(input);
  const mound = new EntranceMound(ground.terrain, ground.blueprint.entrance, MOUND);
  input.doors?.follow(({ x, z }) => mound.openHole(x, z));
  const ops = worldOps(input, mound);
  const dig = digPlan(input, world.nest);
  const growth = input.nestZones
    ? new ZoneGrowth(input.nestZones, places, world.nest, input.nest)
    : null;
  const depots = depotStore(input, labor, planner);
  const brain = colonyBrain(input, world, labor, { planner, places, allocator, ops, dig, depots });
  // The live and the time-away labour see a decision note's shift alike (M2-06b).
  const directives = new DirectiveLens(NOTES_BALANCE.shift);
  const placeNew = newcomerPlacer(input, labor, brain, places);
  settle(input, labor, brain, placeNew);

  const live = liveLabor(input, world, { labor, brain, planner, placeNew });
  const walking = walkingSystems(input, live, directives, world, { planner, ops });
  return {
    ...{ labor, planner, live },
    ...{ paths: world.paths, surface: world.surface, far: places.far, walk: walking.walk },
    activities: activitiesOf(input, labor, live, world),
    plants: world.plants,
    tending: new TendingSwitch(labor.agents),
    tally: ops.tally,
    away: awayLabor(
      input,
      {
        ...{ labor, allocator, planner, ops, brain, places, live, directives, depots },
        dig: awayDig(input, dig),
      },
      world,
    ),
    aphidSeats: world.plants.map((nav) => seatsOf(nav.stem)),
    dig,
    mound,
    systems: [
      ...walking.systems,
      new LaborPlanSystem(labor, planner, dig, growth, buildWork(input, ops)),
    ],
  };
}

/** The walking ants, drawn where they stand. */
function liveLabor(
  { colony, snapshots }: ColonyLaborInput,
  world: LaborGraphs,
  parts: {
    readonly labor: ColonyLabor;
    readonly brain: NpcBrain;
    readonly planner: DemandPlanner;
    readonly placeNew: (i: number) => void;
  },
): AgentLabor {
  const live = new AgentLabor({
    ...{ ...parts, nest: world.nest, paths: world.paths },
    sink: snapshots,
    ground: world.surface,
    avoidCost: DIRECTIVES_BALANCE.marks.avoidStepCost,
    layShowMs: BROOD_BALANCE.layShowMs,
  });
  live.writeSnapshot(0, 0, colony.corpses);
  live.writeSnapshot(0, 0, colony.corpses);
  return live;
}

/** The ants where the save had them; in a new game, or one without them, placed anew. */
function settle(
  { saved, colony }: ColonyLaborInput,
  labor: ColonyLabor,
  brain: NpcBrain,
  placeNew: (i: number) => void,
): void {
  if (saved) {
    labor.restore(saved, placeNew);
    // The nurses' care is not saved: count it from the restored work, as the tick before the
    // save left it, so the first step's rules see the colony as the saved game did (M2-09).
    brain.census(colony);
  } else for (let i = 0; i < labor.agents.count; i++) placeNew(i);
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

/** What each ant is doing, for its card. */
function activitiesOf(
  { food, nest, zones }: ColonyLaborInput,
  labor: ColonyLabor,
  live: AgentLabor,
  world: LaborGraphs,
): LaborActivities {
  return new LaborActivities(labor, live, food, nest, zones, world.far?.region);
}

/** The time-away labour on the colony's own jobs, trip parts and world operations (M2-05). */
function awayLabor(
  input: ColonyLaborInput,
  shared: Pick<
    AwayLaborInput,
    | 'labor'
    | 'allocator'
    | 'planner'
    | 'ops'
    | 'brain'
    | 'places'
    | 'live'
    | 'directives'
    | 'dig'
    | 'depots'
  >,
  world: LaborGraphs,
): AwayLabor {
  return createAwayLabor({
    ...shared,
    ...{ surface: world.surface, doors: input.doors },
    garden: input.ground.blueprint,
    areas: input.ground.areas,
    pacer: input.pacer ?? null,
    weather: input.weather ?? null,
    rng: input.rng,
    aphidMove: gardenAphidMove(),
    eggMove: gardenEggMove(),
    chambers: input.rooms?.brood ?? null,
  });
}

/** The front the diggers dig while away, and the nest's ways to it (M3-03). */
function awayDig(input: ColonyLaborInput, site: DigPlan): AwayLaborInput['dig'] {
  const { sx, sy, voxelMm } = input.nest;
  const entranceX = input.blueprint.entranceXVoxel;
  const ways = { sx, sy, voxelMm, entranceX, detour: AWAY_BALANCE.trips.detour };
  return { site, ways, works: input.works ?? null, pelletMm3: PELLET_MM3 };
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
    input.doors,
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
    input.grounds ?? null,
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
    doors: input.doors,
  });
}

/** Places for the builders: while there is something to build, and soil for it (M8-02). */
function buildWork({ works }: ColonyLaborInput, ops: WorldOps): BuildWork | null {
  if (!works) return null;
  return {
    slots() {
      const missing = works.next()?.missing ?? 0;
      if (missing <= 0) return 0;
      const pellets = Math.floor(ops.soilStock() / PELLET_MM3);
      return Math.min(LABOR_BALANCE.build.maxSlots, Math.ceil(missing), pellets);
    },
  };
}

/** Where the haulers put food down on the way, live and away (M8-03). */
function depotStore(
  { depots, food }: ColonyLaborInput,
  { jobs }: ColonyLabor,
  planner: DemandPlanner,
): DepotStore | null {
  if (!depots) return null;
  return new DepotStore({ ...depots, food, jobs, slotsFor: (item) => planner.slotsFor(item) });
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
    readonly depots: DepotStore | null;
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
    depots: shared.depots,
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
      ...{ dozeMs: DAY_BALANCE.dozeMs, rest: COLONY_WANDER.rest },
      queenPauseMs: COLONY_WANDER.queen.pauseMs,
      hunt: HUNT_BALANCE,
      preyRadiusMm: PREY_BALANCE.bodyRadiusMm,
    },
    rng: input.rng,
    aphidMove: gardenAphidMove(),
    eggMove: gardenEggMove(),
    dig: {
      ...{ site: shared.dig, pelletMm3: PELLET_MM3, works: input.works ?? null },
      ...{ entrance: input.ground.blueprint.entrance, doors: input.doors },
    },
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
