import type { MeshResult } from '@application/ports/MeshingService';
import { SoilMeshSync } from '@application/soil/SoilMeshSync';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import { buildNestGrid } from '@domain/soil/NestBlueprint';
import { AIR, SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { VoxelGrid } from '@domain/soil/VoxelGrid';
import { InlineMeshingService } from '@infrastructure/workers/InlineMeshingService';
import { MESH_PAD } from '@meshing/surfaceNets';

export const MATERIALS = new SoilMaterialTable(SOIL_MATERIALS);
export const LOAM = MATERIALS.idOf('loam');

export function starterNest(): VoxelGrid {
  return buildNestGrid(NEST_SLICE, MATERIALS);
}

/** A solid block of loam with air carved where `carve` says so. */
export function carvedGrid(
  sx: number,
  sy: number,
  sz: number,
  carve: (x: number, y: number, z: number) => boolean,
): VoxelGrid {
  const data = new Uint8Array(sx * sy * sz);
  for (let z = 0; z < sz; z++) {
    for (let y = 0; y < sy; y++) {
      for (let x = 0; x < sx; x++) {
        data[x + sx * (y + sy * z)] = carve(x, y, z) ? AIR : LOAM;
      }
    }
  }
  return new VoxelGrid({ sx, sy, sz, voxelMm: 2 }, data, LOAM);
}

/** Meshes every chunk inline; returns the sync and the latest mesh per chunk. */
export function meshAll(
  grid: VoxelGrid,
  chunk: readonly [number, number, number],
  smoothIterations = 1,
): { sync: SoilMeshSync; meshes: Map<number, MeshResult>; layout: ChunkLayout } {
  const layout = new ChunkLayout(grid, chunk);
  const meshes = new Map<number, MeshResult>();
  const sync = new SoilMeshSync(
    grid,
    layout,
    new InlineMeshingService(),
    { pad: MESH_PAD, smoothIterations },
    (result) => meshes.set(result.key, result),
  );
  sync.requestAll();
  return { sync, meshes, layout };
}

export interface EdgeReport {
  /** Edges used by one triangle that are not on the slice's outer rim. */
  readonly openInside: number;
  /** Edges used by more than two triangles. */
  readonly overused: number;
  readonly triangles: number;
}

/**
 * Welds all chunk meshes by position and counts edge use: a watertight surface uses every
 * edge twice, except along the slice's outer rim (x = 0, x = W, y = 0, z = 0).
 */
export function edgeReport(meshes: Iterable<MeshResult>, grid: VoxelGrid): EdgeReport {
  const ids = new Map<string, number>();
  const points: [number, number, number][] = [];
  const edges = new Map<string, number>();
  let triangles = 0;
  const idOf = (p: Float32Array, v: number): number => {
    const key = `${Math.round((p[v * 3] ?? 0) * 1e4)},${Math.round((p[v * 3 + 1] ?? 0) * 1e4)},${Math.round((p[v * 3 + 2] ?? 0) * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = points.length;
      ids.set(key, id);
      points.push([p[v * 3] ?? 0, p[v * 3 + 1] ?? 0, p[v * 3 + 2] ?? 0]);
    }
    return id;
  };
  for (const mesh of meshes) {
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const a = idOf(mesh.positions, mesh.indices[t] ?? 0);
      const b = idOf(mesh.positions, mesh.indices[t + 1] ?? 0);
      const c = idOf(mesh.positions, mesh.indices[t + 2] ?? 0);
      if (a === b || b === c || a === c) continue;
      triangles++;
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        const key = u < v ? `${u}-${v}` : `${v}-${u}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
  }
  const w = grid.sx * grid.voxelMm;
  const onRim = (p: [number, number, number] | undefined): boolean =>
    p !== undefined &&
    (Math.abs(p[0]) < 1e-3 ||
      Math.abs(p[0] - w) < 1e-3 ||
      Math.abs(p[1]) < 1e-3 ||
      Math.abs(p[2]) < 1e-3);
  let openInside = 0;
  let overused = 0;
  for (const [key, uses] of edges) {
    if (uses > 2) overused++;
    if (uses === 1) {
      const [u, v] = key.split('-').map(Number);
      if (!(onRim(points[u ?? 0]) && onRim(points[v ?? 0]))) openInside++;
    }
  }
  return { openInside, overused, triangles };
}
