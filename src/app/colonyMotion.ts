import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { COLONY_WANDER } from '@content/balance/colony';
import { NAVIGATION } from '@content/balance/navigation';
import { Locomotion } from '@domain/agents/Locomotion';
import { type Walkers, type WanderRole, WanderSystem } from '@domain/agents/WanderSystem';
import type { Colony } from '@domain/colony/Colony';
import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import { NavSpace } from '@domain/nav/NavSpace';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { snapshotCaste } from '@domain/sim/RenderSnapshot';
import type { NestBlueprint } from '@domain/soil/NestBlueprint';
import { depthToY } from '@domain/soil/NestBlueprint';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import type { Zone } from '@domain/world/Zone';

const ROLE_WORKER = 0;
const ROLE_QUEEN = 1;

export interface ColonyMotionInput {
  readonly ground: GardenGround;
  readonly blueprint: NestBlueprint;
  readonly nest: VoxelGrid;
  readonly colony: Colony;
  readonly zones: readonly Zone[];
  readonly seed: number;
  readonly snapshots: SnapshotBuffer;
}

/** Ants walking in the garden and the nest, and the graphs they walk on. */
export interface ColonyMotion {
  readonly wander: WanderSystem;
  readonly paths: Pathfinder;
  readonly moves: Locomotion;
}

/**
 * How the colony's ants walk until they have jobs (M1-02, ADR-0020): both navigation graphs
 * joined at the entrance, and the wander system with two roles. Workers wander between the
 * chambers and a ring around the entrance; the queen keeps to her chamber. Their places are
 * not model state yet: the walk draws from its own seeded stream, outside the saved ones, so
 * a save loads to exactly the state that was saved, and the ants are placed anew.
 */
export function createColonyMotion(input: ColonyMotionInput): ColonyMotion {
  const { ground, blueprint, nest: grid, colony, snapshots } = input;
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
  const paths = new Pathfinder(
    [surface, nest],
    [
      {
        a: { region: REGION_SURFACE, cell: surfaceEntrance },
        b: { region: REGION_NEST, cell: nestEntrance },
      },
    ],
    NAVIGATION.fieldsPerRegion,
  );

  const rng = new SeededRng(input.seed).fork('motion');
  const chamberGoals: number[] = [];
  for (const { centre, radii } of blueprint.chambers) {
    chamberGoals.push(
      ...chamberSpots(nest, grid, centre[0], depthToY(blueprint, centre[1]), radii[0]),
    );
  }
  const queen = colony.queen;
  const home = queen ? input.zones.find((z) => z.id === queen.chamber) : undefined;
  const queenGoals = home ? chamberSpots(nest, grid, home.x, home.y, home.radiusX) : chamberGoals;

  const { worker, queen: queenPace } = COLONY_WANDER;
  const roles: WanderRole[] = [];
  roles[ROLE_WORKER] = {
    goals: { surface: ringGoals(surface, ex, ez, rng), nest: chamberGoals },
    outsideShare: worker.outsideShare,
    speedMmPerS: worker.speedMmPerS,
    pauseMs: worker.pauseMs,
    start: 'goal',
  };
  roles[ROLE_QUEEN] = {
    goals: { surface: [], nest: queenGoals },
    outsideShare: 0,
    speedMmPerS: queenPace.speedMmPerS,
    pauseMs: queenPace.pauseMs,
    start: 'goal',
  };

  const ants = colony.population.agents;
  const walkers: Walkers = {
    ids: Uint32Array.from(ants, (ant) => ant.id),
    roles: Uint8Array.from(ants, (ant) => (ant.caste === 'queen' ? ROLE_QUEEN : ROLE_WORKER)),
    castes: Uint8Array.from(ants, (ant) => snapshotCaste(ant.caste)),
  };
  const moves = new Locomotion(ants.length, [surface, nest]);
  const wander = new WanderSystem(
    moves,
    paths,
    nest,
    roles,
    walkers,
    NAVIGATION.lookaheadCells,
    rng,
    snapshots,
  );
  return { wander, paths, moves };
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
  const { surfaceGoals, surfaceRingMm } = COLONY_WANDER.worker;
  const [inner, outer] = surfaceRingMm;
  const goals: number[] = [];
  for (let tries = 0; goals.length < surfaceGoals && tries < 1_000; tries++) {
    const angle = rng.float() * Math.PI * 2;
    const radius = inner + (outer - inner) * rng.float();
    const cell = surface.nearestWalkable(
      ex + Math.cos(angle) * radius,
      ez + Math.sin(angle) * radius,
      2,
    );
    if (cell >= 0 && !goals.includes(cell)) goals.push(cell);
  }
  return goals;
}
