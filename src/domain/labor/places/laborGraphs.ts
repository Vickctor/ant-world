import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { NAVIGATION } from '@content/balance/navigation';
import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import { ANCHOR_FLOATS, type NavGraph, STEP_STRAIGHT } from '../../nav/NavGraph';
import { NavSpace } from '../../nav/NavSpace';
import { Pathfinder } from '../../nav/Pathfinder';
import type { Door, NestDoors } from '../../nest/NestDoors';
import type { NestBlueprint } from '../../soil/NestBlueprint';
import type { VoxelGrid } from '../../soil/VoxelGrid';
import { CoarseForestNav } from '../../world/CoarseForestNav';
import { FineForest } from '../../world/FineForest';
import type { GardenGround } from '../../world/GardenGround';
import { PlantNav } from '../../world/PlantNav';
import { APHID_SEAT_FLOATS, PlantStem } from '../../world/PlantStem';
import { type PlantShape, pathLeafTip } from '../../world/PlantWay';
import {
  type Portal,
  REGION_NEST,
  REGION_PLANT,
  REGION_SURFACE,
  type RegionId,
} from '../../world/Region';
import { SurfaceNav } from '../../world/SurfaceNav';
import type { FarPlaces, PlantPlaces } from '../brain/LaborPlaces';

/** Each kind of garden plant's way up (content/blueprints/plantShapes.ts). */
const SHAPES: Readonly<Record<keyof typeof PLANT_SHAPES, PlantShape>> = PLANT_SHAPES;

/** The graphs the colony's ants walk on, joined into one world. */
export interface LaborGraphs {
  readonly nest: NavSpace;
  readonly surface: SurfaceNav;
  /** By region id: the garden, the nest, then the plants. */
  readonly graphs: readonly NavGraph[];
  readonly paths: Pathfinder;
  /** The garden's plants the ants climb, by their index in the blueprint (M1-07). */
  readonly plants: readonly PlantNav[];
  readonly plantPlaces: readonly PlantPlaces[];
  /** The 20 m forest's coarse grid and its region, after the plants' (M7-02c2); null: none. */
  readonly far: { readonly region: RegionId; readonly nav: CoarseForestNav } | null;
  /** The fine grids lent to the 20 m forest's regions where ants are (M7-02c2c2); null: none. */
  readonly fine: FineForest | null;
}

/**
 * The garden's and the nest's navigation graphs joined at the entrance, each garden plant's
 * joined to the ground by its path leaf (M1-06, M1-07; ADR-0024, ADR-0025).
 */
export function joinGraphs(
  ground: GardenGround,
  blueprint: NestBlueprint,
  grid: VoxelGrid,
  doors: NestDoors | null = null,
): LaborGraphs {
  const nest = new NavSpace(grid);
  const surface = new SurfaceNav(
    ground.terrain,
    NAVIGATION.surfaceCellMm,
    ground.obstacles,
    NAVIGATION.antClearanceMm,
    DIRECTIVES_BALANCE.trails,
  );
  const { x: ex, z: ez } = ground.blueprint.entrance;
  const surfaceEntrance = surface.nearestWalkable(ex, ez, DOOR_SEARCH_CELLS);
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
  const plantPlaces = joinPlants(plants, { graphs, portals, fields });
  const far = farForest(ground, surface, { graphs, portals, fields });
  const fine = fineForest(ground, far, graphs, fields);
  const paths = new Pathfinder(graphs, portals, fields, fine);
  fine?.bind((region) => paths.forget(region));
  doors?.follow((door) => openDoor(door, { nest, surface, grid, paths }));
  return {
    nest,
    surface,
    graphs,
    far,
    fine,
    paths,
    plants: plants.map(({ nav }) => nav),
    plantPlaces,
  };
}

/** Joins each garden plant's graph to the ground; returns their places. */
function joinPlants(
  plants: ReturnType<typeof gardenPlants>,
  into: { graphs: NavGraph[]; portals: Portal[]; fields: number[] },
): PlantPlaces[] {
  return plants.map(({ nav, groundCell }, k) => {
    const region = REGION_PLANT + k;
    into.graphs[region] = nav;
    into.fields[region] = NAVIGATION.colonyFields.plant;
    into.portals.push({
      a: { region: REGION_SURFACE, cell: groundCell },
      b: { region, cell: nav.footCell },
    });
    const { x, z, radiusMm: reachMm } = nav.stem.plant;
    const seats = seatsOf(nav.stem);
    const seatCells = cellsBeside(nav, seats);
    return { region, x, z, reachMm, aphidCells: nav.aphidCells, seats, seatCells };
  });
}

/** Joins the nest and the garden at the second entrance too, once it is dug (M8-04). */
function openDoor(
  { xVoxel, x, z }: Door,
  parts: Pick<LaborGraphs, 'nest' | 'surface' | 'paths'> & { readonly grid: VoxelGrid },
): void {
  const { nest, surface, grid, paths } = parts;
  // Its last voxel may have gone in this very step.
  nest.sync();
  const outside = surface.nearestWalkable(x, z, DOOR_SEARCH_CELLS);
  const inside = nest.nearestWalkable(xVoxel, grid.sy - 1, grid.sz - 1, 2);
  if (outside < 0 || inside < 0) return;
  paths.openDoor(
    {
      a: { region: REGION_SURFACE, cell: outside },
      b: { region: REGION_NEST, cell: inside },
    },
    { nest: grid.voxelMm / STEP_STRAIGHT, surface: surface.cellMm / STEP_STRAIGHT },
  );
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

/**
 * The 20 m forest's coarse grid as one more region, joined to the fine forest by a few ways
 * out on each side (M7-02c2): a coarse cell just inside the fine forest's edge, opened for
 * it, to the fine cell at its middle, so an ant crosses without a jump (M7-02c2c2).
 */
function farForest(
  ground: GardenGround,
  surface: SurfaceNav,
  { graphs, portals, fields }: { graphs: NavGraph[]; portals: Portal[]; fields: number[] },
): LaborGraphs['far'] {
  const outer = ground.outer;
  if (!outer) return null;
  const exits = exitPoints(outer.innerHalfMm, outer.blueprint.coarseCellMm, surface);
  const nav = new CoarseForestNav(outer, NAVIGATION.antClearanceMm, exits);
  const region = graphs.length;
  graphs[region] = nav;
  fields[region] = NAVIGATION.colonyFields.far;
  for (const exit of exits) {
    portals.push({
      a: { region: REGION_SURFACE, cell: exit.cell },
      b: { region, cell: nav.cellAt(exit.x, exit.z) },
    });
  }
  return { region, nav };
}

/** The fine grids lent to the 20 m forest's regions, after the coarse grid (M7-02c2c2). */
function fineForest(
  ground: GardenGround,
  far: LaborGraphs['far'],
  graphs: NavGraph[],
  fields: number[],
): FineForest | null {
  if (!far || !ground.outer) return null;
  const { cellMm, ...balance } = NAVIGATION.fineForest;
  const fine = new FineForest(
    ground.outer,
    far,
    graphs.length,
    cellMm,
    NAVIGATION.antClearanceMm,
    balance,
  );
  fine.slots.forEach((nav, k) => {
    graphs[fine.first + k] = nav;
    fields[fine.first + k] = NAVIGATION.colonyFields.fine;
  });
  return fine;
}

/** A way out: the middle of a coarse cell just inside the fine forest's edge, its fine cell. */
interface ExitPoint {
  readonly x: number;
  readonly z: number;
  readonly cell: number;
}

/**
 * The ways out on every side: at each place along it, the first coarse cell (of the one
 * there and its two neighbours along the edge) whose middle is a free fine cell with a clear
 * line to the fence.
 */
function exitPoints(edge: number, coarseMm: number, surface: SurfaceNav): ExitPoint[] {
  const ring = edge - coarseMm / 2;
  const inside = edge - EXIT_INSIDE_CELLS * surface.cellMm;
  const out: ExitPoint[] = [];
  for (const along of EXITS_ALONG) {
    for (const [nx, nz] of SIDES) {
      for (const shift of EXIT_SHIFTS) {
        const at = (Math.floor((along * edge) / coarseMm) + 0.5 + shift) * coarseMm;
        const x = nx * ring + nz * at;
        const z = nz * ring + nx * at;
        const cell = surface.nearestWalkable(x, z, 0);
        const fence = surface.nearestWalkable(nx * inside + nz * at, nz * inside + nx * at, 0);
        if (cell < 0 || fence < 0 || !surface.lineOfSight(cell, fence)) continue;
        out.push({ x, z, cell });
        break;
      }
    }
  }
  return out;
}

/** The 20 m forest's places, its cells the coarse grid itself (the insects walk it too). */
export type FarForestPlaces = FarPlaces & { readonly cells: CoarseForestNav };

/** The 20 m forest the scouts walk out into (M7-02c2); null without it. */
export function farPlaces(world: LaborGraphs, ground: GardenGround): FarForestPlaces | null {
  if (!world.far || !ground.outer) return null;
  const { region, nav: cells } = world.far;
  const { innerHalfMm } = ground.outer;
  const { fine } = world;
  return { region, cells, innerHalfMm, firstFine: fine?.first ?? 0, fine: fine?.slots ?? [] };
}

/** The ways out of the fine forest: along each side, as shares of its half side. */
const EXITS_ALONG = [-0.6, 0, 0.6] as const;
/** The four sides, by their outward direction. */
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** The fence: this far inside its edge (fine cells) a way out must still be clear. */
const EXIT_INSIDE_CELLS = 3;
/** Coarse cells along the edge a way out may move to when its own is not clear. */
const EXIT_SHIFTS = [0, 1, -1, 2, -2] as const;

/** Every aphid seat on a plant, in the order the colony fills them. */
export function seatsOf(stem: PlantStem): Float32Array {
  const seats = new Float32Array(stem.seatCount * APHID_SEAT_FLOATS);
  for (let k = 0; k < stem.seatCount; k++) stem.aphidSeat(k, seats, k * APHID_SEAT_FLOATS);
  return seats;
}

/** The cell nearest to each aphid seat on a plant (M8-19). */
function cellsBeside(nav: PlantNav, seats: Float32Array): number[] {
  const at = new Float32Array(ANCHOR_FLOATS);
  const cells: number[] = [];
  for (let o = 0; o < seats.length; o += APHID_SEAT_FLOATS) {
    let best = -1;
    let bestMm = Number.POSITIVE_INFINITY;
    for (const cell of nav.aphidCells) {
      nav.anchor(cell, at, 0);
      const mm = Math.hypot(
        (at[0] ?? 0) - (seats[o] ?? 0),
        (at[1] ?? 0) - (seats[o + 1] ?? 0),
        (at[2] ?? 0) - (seats[o + 2] ?? 0),
      );
      if (mm >= bestMm) continue;
      bestMm = mm;
      best = cell;
    }
    cells.push(best);
  }
  return cells;
}

/** How far (cells) from an entrance's middle the garden cell it comes out at may lie. */
const DOOR_SEARCH_CELLS = 3;

/** How far (cells) from the path leaf's tip the plant's foot on the ground may lie. */
const PLANT_FOOT_SEARCH_CELLS = 3;
