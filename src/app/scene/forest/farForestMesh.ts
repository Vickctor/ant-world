import type { BigForest } from '@domain/world/BigForest';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import type { PropGround } from './groundProps';

/** The far ground's cells (mm): coarse, and a whole number of them meets the fine forest's edge. */
const GROUND_CELL_MM = 125;
/** The floor reaches past the forest's edge to the backdrop, this many half sides out. */
const FLOOR_HALVES = 1.6;
const FLOOR = [0.34, 0.3, 0.2] as const;
const FLOOR_GREEN = [0.27, 0.34, 0.16] as const;
/** The rolling ground the far forest's things stand on. */
export function farPropGround(forest: BigForest): PropGround {
  return {
    halfMm: forest.halfMm,
    entranceMm: [0, 0],
    heightAt: (x, z) => forest.heightAt(x, z),
  };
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
