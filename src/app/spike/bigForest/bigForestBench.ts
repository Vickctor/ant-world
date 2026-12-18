import { SeededRng } from '@domain/core/SeededRng';
import { DistanceField } from '@domain/nav/DistanceField';
import type { NavGraph } from '@domain/nav/NavGraph';
import type { BigForest } from '@domain/world/BigForest';
import { type GroundObstacle, SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { type SaveGrids, saveGridsFor } from '../forestSave';
import { DETAIL_NOW, DETAIL_PAST, DetailMap, REGION_SIZES_MM } from './detailMap';

/** The coarse grids measured (mm) beyond the loaded regions (ADR-0090). */
export const COARSE_CELLS_MM = [50, 100] as const;
/** The fine grid of a loaded region (mm), as the game's. */
const FINE_CELL_MM = 5;
const CLEARANCE_MM = 1.5;
const FIELDS = 8;
const SAMPLE_REGIONS = 6;
/** A goal this far off, as a forager's, for the lazy field. */
const NEAR_GOAL_MM = 2_000;
/**
 * Bytes per navigation cell: blocked, cost and trail (1 each), the adjacency mask (4), the
 * distance (2), the height sample (4).
 */
const BYTES_PER_CELL = 3 + 4 + 2 + 4;
/** The saved sight and moisture grids' cell (mm), as the game's. */
const SAVE_CELL_MM = 20;

export interface CoarseBench {
  readonly cellMm: number;
  readonly cells: number;
  readonly buildMs: number;
  readonly fieldMs: { readonly mean: number; readonly max: number };
  /** A field only as far as a goal 2 m off (the lazy field, M7-02a). */
  readonly nearMs: number;
  readonly kb: number;
}

export interface RegionBench {
  readonly regionMm: number;
  readonly regions: { readonly total: number; readonly loaded: number; readonly now: number };
  readonly cellsPerRegion: number;
  /** Laying one region's fine grid with its obstacles, and a whole field over it. */
  readonly loadMs: number;
  readonly fieldMs: number;
  readonly loadedMb: number;
  /** The save, only what differs from the seed: the loaded regions' sight and moisture. */
  readonly save: SaveGrids;
  /** The same packed: a byte per moisture cell and two per sight cell, in base64 (KB). */
  readonly packedKb: number;
  /** The fine grids held only where the ants are now (MB). */
  readonly nowMb: number;
}

export interface BigForestBench {
  readonly coarse: readonly CoarseBench[];
  readonly regions: readonly RegionBench[];
}

/** Measures the coarse grids, the regions by size and the save (M7-02b). */
export function benchBigForest(forest: BigForest, seed: number): BigForestBench {
  return {
    coarse: COARSE_CELLS_MM.map((cellMm) => benchCoarse(forest.halfMm, cellMm)),
    regions: REGION_SIZES_MM.map((regionMm) => benchRegions(forest, regionMm, seed)),
  };
}

function benchCoarse(halfMm: number, cellMm: number): CoarseBench {
  const start = performance.now();
  const nav = flatNav(2 * halfMm, cellMm, []);
  const buildMs = performance.now() - start;
  const field = new DistanceField(nav.cellCount);
  let total = 0;
  let max = 0;
  for (let i = 0; i < FIELDS; i++) {
    const goal = nav.nearestWalkable(((i / FIELDS) * 2 - 1) * halfMm * 0.8, 0, 3);
    const t0 = performance.now();
    field.reset(nav, goal);
    field.complete();
    const ms = performance.now() - t0;
    total += ms;
    max = Math.max(max, ms);
  }
  const goal = nav.nearestWalkable(0, 0, 3);
  const t0 = performance.now();
  field.reset(nav, goal);
  field.get(nav.nearestWalkable(NEAR_GOAL_MM, 0, 3));
  const nearMs = performance.now() - t0;
  const kb = (nav.cellCount * BYTES_PER_CELL) / 1024;
  return {
    cellMm,
    cells: nav.cellCount,
    buildMs,
    fieldMs: { mean: total / FIELDS, max },
    nearMs,
    kb,
  };
}

function benchRegions(forest: BigForest, regionMm: number, seed: number): RegionBench {
  const map = new DetailMap(forest.halfMm, forest.innerHalfMm, regionMm);
  const loaded = map.count(DETAIL_PAST) + map.count(DETAIL_NOW);
  const cellsPerRegion = (regionMm / FINE_CELL_MM) ** 2;
  let loadMs = 0;
  let fieldMs = 0;
  for (let s = 0; s < SAMPLE_REGIONS; s++) {
    // Regions along a line through the explored circle, with what stands in them.
    const cx = -2_500 + s * 1_000;
    const cz = 1_500;
    const t0 = performance.now();
    const nav = flatNav(regionMm, FINE_CELL_MM, obstaclesIn(forest, cx, cz, regionMm / 2));
    const t1 = performance.now();
    const field = new DistanceField(nav.cellCount);
    field.reset(nav, nav.nearestWalkable(0, 0, 8));
    field.complete();
    loadMs += t1 - t0;
    fieldMs += performance.now() - t1;
  }
  const exploredMm2 = loaded * regionMm * regionMm;
  return {
    regionMm,
    regions: { total: map.levels.length, loaded, now: map.count(DETAIL_NOW) },
    cellsPerRegion,
    loadMs: loadMs / SAMPLE_REGIONS,
    fieldMs: fieldMs / SAMPLE_REGIONS,
    loadedMb: (loaded * cellsPerRegion * BYTES_PER_CELL) / 1024 / 1024,
    save: saveGridsFor(Math.sqrt(exploredMm2) / 2, new SeededRng(seed)),
    packedKb: ((exploredMm2 / SAVE_CELL_MM ** 2) * 3 * 4) / 3 / 1024,
    nowMb: (map.count(DETAIL_NOW) * cellsPerRegion * BYTES_PER_CELL) / 1024 / 1024,
  };
}

/** A flat navigation grid of side `sizeMm`, centred on the origin. */
function flatNav(
  sizeMm: number,
  cellMm: number,
  obstacles: GroundObstacle[],
): NavGraph & SurfaceNav {
  const cells = Math.round(sizeMm / cellMm);
  const terrain = new SurfaceTerrain(cells, cellMm, new Float32Array((cells + 1) ** 2));
  return new SurfaceNav(terrain, cellMm, obstacles, CLEARANCE_MM);
}

/** What stands within `half` of (cx, cz), moved to the region's own origin. */
function obstaclesIn(forest: BigForest, cx: number, cz: number, half: number) {
  const { layout } = forest;
  const out: GroundObstacle[] = [];
  const add = (x: number, z: number, radius: number) => {
    if (Math.abs(x - cx) < half + radius && Math.abs(z - cz) < half + radius) {
      out.push({ x: x - cx, z: z - cz, radius });
    }
  };
  for (const t of layout.trees) add(t.x, t.z, t.radiusMm + 10);
  for (const s of layout.saplings) add(s.x, s.z, 8);
  for (const b of layout.bushes) add(b.x, b.z, b.radiusMm * 0.8);
  for (const s of layout.stones) add(s.x, s.z, s.radiusMm + 3);
  for (const l of layout.logs) add(l.x, l.z, l.thickMm);
  return out;
}
