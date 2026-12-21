import { SeededRng } from '@domain/core/SeededRng';
import type { BigForest, BigForestLayout } from '@domain/world/BigForest';
import { DETAIL_PAST, DETAIL_UNSEEN, type DetailLevel } from '@domain/world/ForestRegions';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { addBush, addSapling } from './forestPlants';
import { addLog, addTrunk, OAK_BARK } from './forestShapes';
import { addStone, type PropGround } from './groundProps';
import { PropMeshBuilder } from './propMesh';

/** Which level a ground point is drawn with, and how wide its levels' patches are (mm). */
export interface DetailLevels {
  readonly regionMm: number;
  at(x: number, z: number): DetailLevel;
}

/** The far ground's cells (mm): coarse, and a whole number of them meets the fine forest's edge. */
const GROUND_CELL_MM = 125;
/** The floor reaches past the forest's edge to the backdrop, this many half sides out. */
const FLOOR_HALVES = 1.6;
const FLOOR = [0.34, 0.3, 0.2] as const;
const FLOOR_GREEN = [0.27, 0.34, 0.16] as const;
/** How dark each level's veil makes it (ADR-0090): dark unseen, thin seen long ago. */
const VEIL = [0.36, 0.74, 1] as const;

/** The big forest's meshes beyond the fine one: its ground and its things by detail level. */
export interface BigForestMeshes {
  readonly ground: TerrainMesh;
  /** Unseen: the big trees and the logs, dark. */
  readonly unseen: PropMesh;
  /** Seen long ago: trees, saplings, logs, bushes and stones, under a thin veil. */
  readonly past: PropMesh;
  readonly ms: number;
}

/**
 * Builds the 20 × 20 m forest's stand-in meshes (M7-02b) for the detail `map`: what a region
 * shows follows its level; the fine forest in the middle is drawn by the scene as before.
 */
export function buildBigForest(forest: BigForest, map: DetailLevels): BigForestMeshes {
  const start = performance.now();
  const unseen = new PropMeshBuilder();
  const past = new PropMeshBuilder();
  const ground = farPropGround(forest);
  drawLandmarks(forest, ground, (x, z) => {
    const level = map.at(x, z);
    if (level === DETAIL_UNSEEN) return unseen;
    return level === DETAIL_PAST ? past : null;
  });
  const { saplings, bushes, stones } = forest.layout;
  const seen = ({ x, z }: { x: number; z: number }) => map.at(x, z) === DETAIL_PAST;
  drawUnderstorey(past, ground, {
    saplings: saplings.filter(seen),
    bushes: bushes.filter(seen),
    stones: stones.filter(seen),
  });
  return {
    ground: buildFarGround(forest, (x, z) => veilAt(map, x, z)),
    unseen: veiled(unseen.build(), DETAIL_UNSEEN),
    past: veiled(past.build(), DETAIL_PAST),
    ms: performance.now() - start,
  };
}

/** The rolling ground the far forest's things stand on. */
export function farPropGround(forest: BigForest): PropGround {
  return {
    halfMm: forest.halfMm,
    entranceMm: [0, 0],
    heightAt: (x, z) => forest.heightAt(x, z),
  };
}

/** The big trees and logs as one mesh, seen from afar at every level (M7-02c3). */
export function buildLandmarks(forest: BigForest): PropMesh {
  const mesh = new PropMeshBuilder();
  drawLandmarks(forest, farPropGround(forest), () => mesh);
  return mesh.build();
}

/** Draws each big tree and log into the mesh `into` gives for its place. */
function drawLandmarks(
  forest: BigForest,
  ground: PropGround,
  into: (x: number, z: number) => PropMeshBuilder | null,
): void {
  const { layout } = forest;
  for (const tree of layout.trees) {
    const mesh = into(tree.x, tree.z);
    const foot = { x: tree.x, z: tree.z, radius: tree.radiusMm };
    const bark = tree.species === 'oak' ? OAK_BARK : undefined;
    if (mesh) addTrunk(mesh, ground, foot, new SeededRng(tree.seed), bark);
  }
  for (const log of layout.logs) {
    const mesh = into(log.x, log.z);
    if (mesh) addLog(mesh, ground, log);
  }
}

/** What a region shows once an ant has been there. */
export type Understorey = Pick<BigForestLayout, 'saplings' | 'bushes' | 'stones'>;

export function drawUnderstorey(
  mesh: PropMeshBuilder,
  ground: PropGround,
  { saplings, bushes, stones }: Understorey,
): void {
  for (const sapling of saplings) addSapling(mesh, ground, sapling, new SeededRng(sapling.seed));
  for (const bush of bushes) addBush(mesh, ground, bush, new SeededRng(bush.seed));
  for (const stone of stones) {
    addStone(mesh, ground, stone.x, stone.z, stone.radiusMm, new SeededRng(stone.seed));
  }
}

/** Darkens a mesh's colours by its level's veil. */
function veiled(mesh: PropMesh, level: DetailLevel): PropMesh {
  const shade = VEIL[level];
  const { colors } = mesh;
  for (let k = 0; k < colors.length; k++) colors[k] = Math.round((colors[k] ?? 0) * shade);
  return mesh;
}

/**
 * The rolling forest floor round the fine forest, a hole where that lies; mottled brown and
 * green, times `shadeAt` a vertex's place.
 */
export function buildFarGround(
  forest: BigForest,
  shadeAt: (x: number, z: number) => number,
): TerrainMesh {
  const half = Math.ceil((forest.halfMm * FLOOR_HALVES) / GROUND_CELL_MM) * GROUND_CELL_MM;
  const cells = Math.round((2 * half) / GROUND_CELL_MM);
  const side = cells + 1;
  const positions = new Float32Array(side * side * 3);
  const normals = new Float32Array(side * side * 3);
  const colors = new Uint8Array(side * side * 4);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const v = j * side + i;
      const x = -half + i * GROUND_CELL_MM;
      const z = -half + j * GROUND_CELL_MM;
      positions[v * 3] = x;
      positions[v * 3 + 1] = forest.heightAt(x, z);
      positions[v * 3 + 2] = z;
      normals[v * 3 + 1] = 1;
      const shade = shadeAt(x, z);
      const green = 0.5 + 0.5 * Math.sin(x * 0.0031 + 1.3) * Math.sin(z * 0.0027 + 0.4);
      for (let k = 0; k < 3; k++) {
        const base = (FLOOR[k] ?? 0) + ((FLOOR_GREEN[k] ?? 0) - (FLOOR[k] ?? 0)) * green;
        colors[v * 4 + k] = Math.round(base * shade * 255);
      }
      colors[v * 4 + 3] = 255;
    }
  }
  return { positions, normals, colors, indices: groundIndices(cells, forest.innerHalfMm, half) };
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/** The mean veil of the regions round (x, z), so the baked veil's edge is soft. */
function veilAt(map: DetailLevels, x: number, z: number): number {
  const soft = map.regionMm / 2;
  let shade = 0;
  for (const [dx, dz] of CORNERS) shade += VEIL[map.at(x + dx * soft, z + dz * soft)];
  return shade / CORNERS.length;
}

/** Two upward-facing triangles per cell outside the fine forest. */
function groundIndices(cells: number, innerHalfMm: number, half: number): Uint32Array {
  const side = cells + 1;
  const out: number[] = [];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const x = -half + (i + 0.5) * GROUND_CELL_MM;
      const z = -half + (j + 0.5) * GROUND_CELL_MM;
      if (Math.max(Math.abs(x), Math.abs(z)) < innerHalfMm) continue;
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      out.push(a, d, b, a, c, d);
    }
  }
  return Uint32Array.from(out);
}
