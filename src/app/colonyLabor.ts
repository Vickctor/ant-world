import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { COLONY_WANDER } from '@content/balance/colony';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NAVIGATION } from '@content/balance/navigation';
import { Locomotion } from '@domain/agents/Locomotion';
import { RouteFollower } from '@domain/agents/RouteFollower';
import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import { AgentLabor } from '@domain/labor/AgentLabor';
import { AntAgents } from '@domain/labor/AntAgents';
import { ColonyLabor, type SavedLabor } from '@domain/labor/ColonyLabor';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { LaborActivities } from '@domain/labor/LaborActivities';
import { LaborAllocator } from '@domain/labor/LaborAllocator';
import { LaborPlanSystem, NpcSystem } from '@domain/labor/LaborSystems';
import { type BrainContext, type LaborPlaces, NpcBrain } from '@domain/labor/NpcBrain';
import { TripStats } from '@domain/labor/TripStats';
import { ColonyWorldOps, foodNatures } from '@domain/labor/WorldOps';
import { NavSpace } from '@domain/nav/NavSpace';
import { Pathfinder } from '@domain/nav/Pathfinder';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { NestBlueprint } from '@domain/soil/NestBlueprint';
import { depthToY } from '@domain/soil/NestBlueprint';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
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
  readonly species: SpeciesProfile;
  readonly needs: NeedsEvaluator;
  readonly seed: number;
  /** The game's saved `npc` stream: every choice the ants make draws from it. */
  readonly rng: Rng;
  /** The work as saved; null in a new game or a save from before M1-06. */
  readonly saved: SavedLabor | null;
  readonly snapshots: SnapshotBuffer;
}

/** The colony at work, and the graphs it walks on. */
export interface ColonyWork {
  readonly labor: ColonyLabor;
  readonly live: AgentLabor;
  readonly paths: Pathfinder;
  readonly activities: LaborActivities;
  /** The ants (every NPC period) and the demand planner (every second). */
  readonly systems: readonly SimSystem[];
}

/**
 * The colony's work (M1-06, ADR-0024): both navigation graphs joined at the entrance, the
 * places the ants go to, and the labour that walks them, put back from the save when there
 * is one. Ants a save does not know start resting in the chambers and decide on their first
 * tick.
 */
export function createColonyLabor(input: ColonyLaborInput): ColonyWork {
  const { ground, blueprint, nest: grid, colony, food, snapshots, rng } = input;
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
  const graphs = [surface, nest];
  const fields = [];
  fields[REGION_SURFACE] = NAVIGATION.colonyFields.surface;
  fields[REGION_NEST] = NAVIGATION.colonyFields.nest;
  const paths = new Pathfinder(
    graphs,
    [
      {
        a: { region: REGION_SURFACE, cell: surfaceEntrance },
        b: { region: REGION_NEST, cell: nestEntrance },
      },
    ],
    fields,
  );

  const places = colonyPlaces(input, nest, surface);
  const agents = new AntAgents(colony);
  const moves = new Locomotion(agents.count, graphs);
  const route = new RouteFollower(moves, paths, NAVIGATION.lookaheadCells);
  const saved = input.saved;
  const labor = new ColonyLabor({
    agents,
    moves,
    route,
    jobs: new JobBoard(saved?.jobs ?? [], saved?.nextJobId ?? 1),
    trips: new TripStats(LABOR_BALANCE.tripWeight, saved?.trips ?? null),
  });

  const natures = foodNatures(FOOD_BALANCE.kinds);
  const planner = new DemandPlanner(natures, LABOR_BALANCE);
  const brain = new NpcBrain({
    agents,
    moves,
    route,
    allocator: new LaborAllocator(input.species, input.needs, LABOR_BALANCE, { x: ex, z: ez }),
    planner,
    jobs: labor.jobs,
    trips: labor.trips,
    ops: new ColonyWorldOps(food, colony.stores, natures),
    places,
    surface,
    balance: {
      ...LABOR_BALANCE,
      workerPauseMs: COLONY_WANDER.worker.pauseMs,
      queenPauseMs: COLONY_WANDER.queen.pauseMs,
    },
    rng,
  });

  // A new ant rests on a chamber floor (the queen in hers), facing any way.
  const placeNew = (i: number) => {
    const spots = agents.caste(i) === 'queen' ? places.queen : places.home;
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

  const live = new AgentLabor({ labor, brain, nest, paths, planner, sink: snapshots });
  live.writeSnapshot(0, 0);
  live.writeSnapshot(0, 0);
  const ctx: BrainContext = {
    colony,
    food,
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
    systems: [new NpcSystem(live, ctx), new LaborPlanSystem(labor, planner)],
  };
}

/** Where the colony's ants go: chamber floors, the store chamber, the queen's, the garden. */
function colonyPlaces(input: ColonyLaborInput, nest: NavSpace, surface: SurfaceNav): LaborPlaces {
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
  };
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
