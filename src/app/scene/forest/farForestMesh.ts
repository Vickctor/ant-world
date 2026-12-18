import { SeededRng } from '@domain/core/SeededRng';
import type { BigForest } from '@domain/world/BigForest';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { addBush, addSapling } from './forestPlants';
import { addLog, addTrunk, OAK_BARK } from './forestShapes';
import { addStone, type PropGround } from './groundProps';
import { PropMeshBuilder } from './propMesh';

/** The three detail levels of the big forest (ADR-0090). */
export const DETAIL_UNSEEN = 0;
export const DETAIL_PAST = 1;
export const DETAIL_NOW = 2;
export type DetailLevel = typeof DETAIL_UNSEEN | typeof DETAIL_PAST | typeof DETAIL_NOW;

/** Which level a ground point is drawn with, and how wide its levels' patches are (mm). */
export interface DetailLevels {
  readonly regionMm: number;
  at(x: number, z: number): DetailLevel;
}

/** The far ground's cells (mm): coarse, it is seen from afar. */
const GROUND_CELL_MM = 150;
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
  const ground: PropGround = {
    halfMm: forest.halfMm,
    entranceMm: [0, 0],
    heightAt: (x, z) => forest.heightAt(x, z),
  };
  drawLandmarks(forest, ground, map, unseen, past);
  drawUnderstorey(forest, ground, map, past);
  return {
    ground: buildGround(forest, map),
    unseen: veiled(unseen.build(), DETAIL_UNSEEN),
    past: veiled(past.build(), DETAIL_PAST),
    ms: performance.now() - start,
  };
}

/** The big trees and logs, seen from afar at every level. */
function drawLandmarks(
  forest: BigForest,
  ground: PropGround,
  map: DetailLevels,
  unseen: PropMeshBuilder,
  past: PropMeshBuilder,
): void {
  const { layout } = forest;
  const into = (x: number, z: number): PropMeshBuilder | null => {
    const level = map.at(x, z);
    if (level === DETAIL_UNSEEN) return unseen;
    return level === DETAIL_PAST ? past : null;
  };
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

/** Saplings, bushes and stones: only where the colony has been. */
function drawUnderstorey(
  forest: BigForest,
  ground: PropGround,
  map: DetailLevels,
  past: PropMeshBuilder,
): void {
  const { layout } = forest;
  const seen = (x: number, z: number) => map.at(x, z) === DETAIL_PAST;
  for (const sapling of layout.saplings) {
    if (seen(sapling.x, sapling.z)) addSapling(past, ground, sapling, new SeededRng(sapling.seed));
  }
  for (const bush of layout.bushes) {
    if (seen(bush.x, bush.z)) addBush(past, ground, bush, new SeededRng(bush.seed));
  }
  for (const stone of layout.stones) {
    if (seen(stone.x, stone.z)) {
      addStone(past, ground, stone.x, stone.z, stone.radiusMm, new SeededRng(stone.seed));
    }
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
 * The flat forest floor round the fine forest, a hole where that lies; mottled brown and
 * green, each vertex veiled by the mean level round it, so the veil's edge is soft.
 */
function buildGround(forest: BigForest, map: DetailLevels): TerrainMesh {
  const half = Math.ceil((forest.halfMm * FLOOR_HALVES) / GROUND_CELL_MM) * GROUND_CELL_MM;
  const cells = Math.round((2 * half) / GROUND_CELL_MM);
  const side = cells + 1;
  const positions = new Float32Array(side * side * 3);
  const normals = new Float32Array(side * side * 3);
  const colors = new Uint8Array(side * side * 4);
  const soft = map.regionMm / 2;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const v = j * side + i;
      const x = -half + i * GROUND_CELL_MM;
      const z = -half + j * GROUND_CELL_MM;
      positions[v * 3] = x;
      positions[v * 3 + 1] = forest.heightAt(x, z);
      positions[v * 3 + 2] = z;
      normals[v * 3 + 1] = 1;
      let shade = 0;
      for (const [dx, dz] of CORNERS) shade += VEIL[map.at(x + dx * soft, z + dz * soft)];
      shade /= CORNERS.length;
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
