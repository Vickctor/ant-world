import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { APHID_BALANCE } from '@content/balance/aphids';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_WANDER } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NAVIGATION } from '@content/balance/navigation';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import { Locomotion } from '@domain/agents/Locomotion';
import { RouteFollower } from '@domain/agents/RouteFollower';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import { AgentLabor } from '@domain/labor/AgentLabor';
import { AntAgents } from '@domain/labor/AntAgents';
import type { BrainContext } from '@domain/labor/brain/BrainContext';
import type {
  BroodPlaces,
  LaborPlaces,
  MiddenPlaces,
  PlantPlaces,
} from '@domain/labor/brain/LaborPlaces';
import { ColonyLabor, type SavedLabor } from '@domain/labor/ColonyLabor';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { LaborActivities } from '@domain/labor/LaborActivities';
import { LaborAllocator } from '@domain/labor/LaborAllocator';
import { LaborPlanSystem, NpcSystem } from '@domain/labor/LaborSystems';
import { NpcBrain } from '@domain/labor/NpcBrain';
import { TripStats } from '@domain/labor/TripStats';
import type { WorkShares } from '@domain/labor/WorkShares';
import { ColonyWorldOps, foodNatures } from '@domain/labor/WorldOps';
import { ANCHOR_FLOATS, type NavGraph } from '@domain/nav/NavGraph';
import { NavSpace } from '@domain/nav/NavSpace';
import { Occupancy } from '@domain/nav/Occupancy';
import { Pathfinder } from '@domain/nav/Pathfinder';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { NestBlueprint } from '@domain/soil/NestBlueprint';
import { depthToY } from '@domain/soil/NestBlueprint';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { AphidColonies } from '@domain/world/AphidColony';
import type { AphidTending } from '@domain/world/AphidSystem';
import type { GardenGround } from '@domain/world/GardenGround';
import type { MarkRegistry } from '@domain/world/MarkRegistry';
import { PlantNav } from '@domain/world/PlantNav';
import { APHID_SEAT_FLOATS, PlantStem } from '@domain/world/PlantStem';
import { type PlantShape, pathLeafTip } from '@domain/world/PlantWay';
import { type Portal, REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import type { SurfaceFood } from '@domain/world/SurfaceFood';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { type Zone, zoneFor } from '@domain/world/Zone';

export interface ColonyLaborInput {
  readonly ground: GardenGround;
  readonly blueprint: NestBlueprint;
  readonly nest: VoxelGrid;
  readonly colony: Colony;
  readonly zones: readonly Zone[];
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
  /** Slots for the colony's ants: room to grow as workers hatch (M2-01). */
  readonly capacity: number;
}

/** The colony at work, and the graphs it walks on. */
export interface ColonyWork {
  readonly labor: ColonyLabor;
  readonly live: AgentLabor;
  readonly paths: Pathfinder;
  readonly activities: LaborActivities;
  /** The garden's plants the ants climb, by their index in the blueprint (M1-07). */
  readonly plants: readonly PlantNav[];
  /** How many ants tend each plant's aphids now. */
  readonly tending: AphidTending;
  /** Where the aphids sit on each plant, for the view (`AphidColonyInfo.seats`). */
  readonly aphidSeats: readonly Float32Array[];
  /** The ants (every NPC period) and the demand planner (every second). */
  readonly systems: readonly SimSystem[];
}

/** Each kind of garden plant's way up (content/blueprints/plantShapes.ts). */
const SHAPES: Readonly<Record<keyof typeof PLANT_SHAPES, PlantShape>> = PLANT_SHAPES;

/**
 * The colony's work (M1-06, ADR-0024): the garden's and the nest's navigation graphs joined
 * at the entrance, each garden plant's joined to the ground by its path leaf (M1-07,
 * ADR-0025), the places the ants go to, and the labour that walks them, put back from the
 * save when there is one. Ants a save does not know start resting in the chambers and decide
 * on their first tick.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export function createColonyLabor(input: ColonyLaborInput): ColonyWork {
  const { ground, blueprint, nest: grid, colony, food, aphids, snapshots, rng } = input;
  const nest = new NavSpace(grid);
  const surface = new SurfaceNav(
    ground.terrain,
    NAVIGATION.surfaceCellMm,
    ground.obstacles,
    NAVIGATION.antClearanceMm,
  );
  const { x: ex, z: ez } = ground.blueprint.entrance;
  const surfaceEntrance = surface.nearestWalkable(ex, ez, 3);
  const nestEntrance = nest.nearestWalkable(blueprint.entranceXVoxel, grid.sy - 1, grid.sz - 1, 2);
  if (surfaceEntrance < 0 || nestEntrance < 0) {
    throw new Error('The nest entrance has no walkable cell');
  }
  const graphs: NavGraph[] = [surface, nest];
  const fields: number[] = [];
  fields[REGION_SURFACE] = NAVIGATION.colonyFields.surface;
  fields[REGION_NEST] = NAVIGATION.colonyFields.nest;
  const portals: Portal[] = [
    {
      a: { region: REGION_SURFACE, cell: surfaceEntrance },
      b: { region: REGION_NEST, cell: nestEntrance },
    },
  ];
  const plants = gardenPlants(ground, surface);
  const plantPlaces: PlantPlaces[] = [];
  plants.forEach(({ nav, groundCell }, k) => {
    const region = REGION_PLANT + k;
    graphs[region] = nav;
    fields[region] = NAVIGATION.colonyFields.plant;
    portals.push({
      a: { region: REGION_SURFACE, cell: groundCell },
      b: { region, cell: nav.footCell },
    });
    const plant = nav.stem.plant;
    plantPlaces.push({
      region,
      x: plant.x,
      z: plant.z,
      reachMm: plant.radiusMm,
      aphidCells: nav.aphidCells,
    });
  });
  const paths = new Pathfinder(graphs, portals, fields);

  const places = colonyPlaces(input, nest, surface, plantPlaces);
  const agents = new AntAgents(colony, input.capacity);
  const occupancy = new Occupancy(
    graphs.map((graph) => graph.cellCount),
    NAVIGATION.crowd.cellCapacity,
  );
  const moves = new Locomotion(agents.count, graphs, occupancy, agents.capacity);
  const route = new RouteFollower(moves, paths, NAVIGATION.lookaheadCells, {
    occupancy,
    patienceMs: NAVIGATION.crowd.patienceMs,
  });
  const saved = input.saved;
  const labor = new ColonyLabor({
    agents,
    moves,
    route,
    jobs: new JobBoard(saved?.jobs ?? [], saved?.nextJobId ?? 1),
    trips: new TripStats(LABOR_BALANCE.tripWeight, saved?.trips ?? null),
  });

  const natures = foodNatures(FOOD_BALANCE.kinds);
  const midden = ground.blueprint.midden;
  const planner = new DemandPlanner(
    natures,
    LABOR_BALANCE,
    APHID_BALANCE,
    ground.blueprint.plants,
    midden,
  );
  const brain = new NpcBrain({
    agents,
    moves,
    route,
    allocator: new LaborAllocator(
      input.species,
      input.needs,
      LABOR_BALANCE,
      { x: ex, z: ez },
      ground.blueprint.plants,
      midden,
    ),
    planner,
    jobs: labor.jobs,
    trips: labor.trips,
    ops: new ColonyWorldOps(food, aphids, colony.stores, colony.waste, natures),
    places,
    surface,
    balance: {
      ...LABOR_BALANCE,
      nurse: { ...LABOR_BALANCE.nurse, carry: BROOD_BALANCE.carry },
      workerPauseMs: COLONY_WANDER.worker.pauseMs,
      dozeMs: DAY_BALANCE.dozeMs,
      queenPauseMs: COLONY_WANDER.queen.pauseMs,
    },
    rng,
  });

  // A new ant rests on a chamber floor (the queen in hers, a hatchling by the brood),
  // facing any way.
  const startCount = agents.count;
  const placeNew = (i: number) => {
    const spots = agents.caste(i) === 'queen' || i >= startCount ? places.queen : places.home;
    moves.place(i, REGION_NEST, spots[rng.int(spots.length)] ?? 0, rng.float() * Math.PI * 2);
    const pace =
      agents.caste(i) === 'queen'
        ? COLONY_WANDER.queen.speedMmPerS
        : COLONY_WANDER.worker.speedMmPerS;
    moves.speed[i] = pace[0] + (pace[1] - pace[0]) * rng.float();
    brain.start(i);
  };
  if (saved) labor.restore(saved, placeNew);
  else for (let i = 0; i < agents.count; i++) placeNew(i);

  const live = new AgentLabor({
    labor,
    brain,
    nest,
    paths,
    planner,
    sink: snapshots,
    ground: surface,
    avoidCost: DIRECTIVES_BALANCE.marks.avoidStepCost,
    placeNew,
    layShowMs: BROOD_BALANCE.layShowMs,
  });
  live.writeSnapshot(0, 0);
  live.writeSnapshot(0, 0);
  const ctx: BrainContext = {
    colony,
    food,
    aphids,
    shares: input.shares,
    marks: input.marks,
    sheltering: false,
    outsideShare: 1,
    resting: false,
    events: { emit: () => {} },
    tick: 0,
    simMs: 0,
    dtMs: 0,
    bioMs: 0,
  };
  return {
    labor,
    live,
    paths,
    activities: new LaborActivities(labor, live, food, grid, input.zones),
    plants: plants.map(({ nav }) => nav),
    tending: agents,
    aphidSeats: plants.map(({ nav }) => seatsOf(nav.stem)),
    systems: [
      new NpcSystem(live, ctx, WEATHER_BALANCE.shelter),
      new LaborPlanSystem(labor, planner),
    ],
  };
}

/**
 * Every garden plant's way up, on the ground the model stands on, from the garden cell by its
 * path leaf's tip: there the ants step from the garden's graph onto the plant's.
 */
function gardenPlants(
  ground: GardenGround,
  surface: SurfaceNav,
): { nav: PlantNav; groundCell: number }[] {
  const anchor = new Float32Array(ANCHOR_FLOATS);
  return ground.blueprint.plants.map((plant) => {
    const shape = SHAPES[plant.kind];
    const tip = pathLeafTip(plant, shape);
    const groundCell = surface.nearestWalkable(tip.x, tip.z, PLANT_FOOT_SEARCH_CELLS);
    if (groundCell < 0) throw new Error(`No garden cell by the ${plant.kind}'s leaf`);
    surface.anchor(groundCell, anchor, 0);
    const start = { x: anchor[0] ?? 0, y: anchor[1] ?? 0, z: anchor[2] ?? 0 };
    const stem = new PlantStem(plant, shape, ground.terrain, ground.plantBase(plant), start);
    return { nav: new PlantNav(stem), groundCell };
  });
}

/** Every aphid seat on a plant, in the order the colony fills them. */
function seatsOf(stem: PlantStem): Float32Array {
  const seats = new Float32Array(stem.seatCount * APHID_SEAT_FLOATS);
  for (let k = 0; k < stem.seatCount; k++) stem.aphidSeat(k, seats, k * APHID_SEAT_FLOATS);
  return seats;
}

/** How far (cells) from the path leaf's tip the plant's foot on the ground may lie. */
const PLANT_FOOT_SEARCH_CELLS = 3;

/**
 * Where the colony's ants go: chamber floors, the store chamber, the queen's, the garden, the
 * plants' aphids, the midden, and the young's piles in the brood chambers (M2-02).
 */
function colonyPlaces(
  input: ColonyLaborInput,
  nest: NavSpace,
  surface: SurfaceNav,
  plants: readonly PlantPlaces[],
): LaborPlaces {
  const { blueprint, nest: grid, colony, zones } = input;
  const home: number[] = [];
  for (const { centre, radii } of blueprint.chambers) {
    home.push(...chamberSpots(nest, grid, centre[0], depthToY(blueprint, centre[1]), radii[0]));
  }
  const spotsOf = (zone: Zone | null | undefined) =>
    zone ? chamberSpots(nest, grid, zone.x, zone.y, zone.radiusX) : home;
  const queen = colony.queen;
  const { x: ex, z: ez } = input.ground.blueprint.entrance;
  return {
    home,
    store: spotsOf(zoneFor(zones, 'store')),
    queen: spotsOf(queen ? zones.find((z) => z.id === queen.chamber) : null),
    // From the seed alone, not the game's streams: the same garden every time it loads.
    patrol: ringGoals(surface, ex, ez, new SeededRng(input.seed).fork('patrol')),
    plants,
    midden: middenPlaces(input.ground.blueprint.midden, surface),
    brood: zones.map((zone) => (zone.purpose === 'brood' ? broodPlaces(nest, grid, zone) : null)),
  };
}

/**
 * A brood chamber's floor by each stage's pile (M2-02): the cells across the pile's middle
 * (`BROOD_BALANCE.pileAt`), where the nurses feed, pick up and put down the young.
 */
function broodPlaces(nest: NavSpace, grid: VoxelGrid, zone: Zone): BroodPlaces {
  const { pileAt } = BROOD_BALANCE;
  const pile = (at: number) => {
    const spots: number[] = [];
    const middle = zone.x + at * zone.radiusX;
    for (const dx of BROOD_PILE_CELLS) {
      for (const cell of chamberSpots(nest, grid, middle + dx, zone.y, 0)) {
        if (!spots.includes(cell)) spots.push(cell);
      }
    }
    return spots;
  };
  return { cells: { egg: pile(pileAt.egg), larva: pile(pileAt.larva), pupa: pile(pileAt.pupa) } };
}

/** Voxels either side of a pile's middle the nurses stand at. */
const BROOD_PILE_CELLS = [-1, 0, 1] as const;

/** The garden cells on the midden (M1-10): every walkable cell whose centre lies on it. */
function middenPlaces(
  midden: { readonly x: number; readonly z: number; readonly radiusMm: number },
  surface: SurfaceNav,
): MiddenPlaces {
  const cells: number[] = [];
  const step = surface.cellMm;
  const anchor = new Float32Array(ANCHOR_FLOATS);
  const reach = Math.ceil(midden.radiusMm / step);
  for (let dz = -reach; dz <= reach; dz++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const cell = surface.nearestWalkable(midden.x + dx * step, midden.z + dz * step, 0);
      if (cell < 0 || cells.includes(cell)) continue;
      surface.anchor(cell, anchor, 0);
      const x = (anchor[0] ?? 0) - midden.x;
      const z = (anchor[2] ?? 0) - midden.z;
      if (Math.hypot(x, z) <= midden.radiusMm) cells.push(cell);
    }
  }
  if (cells.length === 0) {
    const centre = surface.nearestWalkable(midden.x, midden.z, 3);
    if (centre >= 0) cells.push(centre);
  }
  return { x: midden.x, z: midden.z, cells };
}

/** Floor cells across a chamber (grid coordinates, y up), nearest the cut face first. */
function chamberSpots(nest: NavSpace, grid: VoxelGrid, x: number, y: number, rx: number): number[] {
  const spots: number[] = [];
  for (const fraction of COLONY_WANDER.chamberSpots) {
    const sx = Math.round(x + fraction * rx);
    for (let z = grid.sz - 1; z >= 0; z--) {
      const cell = nest.floorBelow(sx, Math.round(y), z);
      if (cell >= 0) {
        if (!spots.includes(cell)) spots.push(cell);
        break;
      }
    }
  }
  return spots;
}

/** Free garden cells in a ring around the entrance (mm). */
function ringGoals(surface: SurfaceNav, ex: number, ez: number, rng: Rng): number[] {
  const { waypoints, waypointRingMm } = LABOR_BALANCE.scout;
  const [inner, outer] = waypointRingMm;
  const goals: number[] = [];
  for (let tries = 0; goals.length < waypoints && tries < 1_000; tries++) {
    const angle = rng.float() * Math.PI * 2;
    // Even over the ring's area, not crowded towards the middle.
    const radius = Math.sqrt(inner * inner + (outer * outer - inner * inner) * rng.float());
    const cell = surface.nearestWalkable(
      ex + Math.cos(angle) * radius,
      ez + Math.sin(angle) * radius,
      2,
    );
    if (cell >= 0 && !goals.includes(cell)) goals.push(cell);
  }
  return goals;
}
