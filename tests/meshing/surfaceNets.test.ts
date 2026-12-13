import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { MESH_PAD, SOIL_BYTES_PER_VERTEX, surfaceNets } from '@meshing/surfaceNets';
import { describe, expect, it } from 'vitest';
import { carvedGrid, edgeReport, meshAll, starterNest } from '../support/soilFixtures';

describe('surfaceNets', () => {
  it('meshes the starting nest watertight across chunk seams', () => {
    const grid = starterNest();
    const { meshes, layout } = meshAll(grid, NEST_SLICE.chunkVoxels);
    expect(layout.count).toBe(20);
    expect(meshes.size).toBe(20);
    const report = edgeReport(meshes.values(), grid);
    expect(report.triangles).toBeGreaterThan(20_000);
    expect(report.openInside).toBe(0);
    expect(report.overused).toBe(0);
  });

  it('stays watertight without smoothing and with two passes', () => {
    const grid = starterNest();
    // Unsmoothed, voxels touching only along an edge give a few non-manifold edges (shared
    // by four triangles), but still no hole; smoothing removes them.
    const raw = edgeReport(meshAll(grid, NEST_SLICE.chunkVoxels, 0).meshes.values(), grid);
    expect(raw.openInside).toBe(0);
    const smooth = edgeReport(meshAll(grid, NEST_SLICE.chunkVoxels, 2).meshes.values(), grid);
    expect(smooth.openInside).toBe(0);
    expect(smooth.overused).toBe(0);
  });

  it('closes a cavity inside one chunk on its own', () => {
    // A pocket that does not reach the cut face: a closed surface, no rim.
    const grid = carvedGrid(
      16,
      16,
      8,
      (x, y, z) => x >= 6 && x < 10 && y >= 6 && y < 9 && z >= 2 && z < 5,
    );
    const { meshes } = meshAll(grid, [16, 16, 8]);
    const report = edgeReport(meshes.values(), grid);
    expect(report.openInside).toBe(0);
    expect(report.overused).toBe(0);
    expect(report.triangles).toBeGreaterThan(0);
  });

  it('snaps the cut face flat and keeps tunnel walls behind it', () => {
    const grid = carvedGrid(20, 20, 6, (x, y, z) => x >= 5 && x < 15 && y >= 8 && y < 10 && z >= 3);
    const { meshes } = meshAll(grid, [32, 32, 6], 0);
    const mesh = meshes.get(0);
    if (!mesh) throw new Error('no mesh');
    const cutMm = 6 * 2;
    let onCut = 0;
    let behind = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const z = mesh.positions[v * 3 + 2] ?? 0;
      expect(z).toBeLessThanOrEqual(cutMm + 1e-6);
      if (z === cutMm) {
        onCut++;
        expect(mesh.soil[v * SOIL_BYTES_PER_VERTEX + 1]).toBe(0);
      } else {
        behind++;
      }
    }
    expect(onCut).toBeGreaterThan(300);
    expect(behind).toBeGreaterThan(0);
    // The tunnel's back wall sits flat at the carved depth (z = 3 voxels).
    const back = [...Array(mesh.positions.length / 3).keys()].filter((v) => {
      const x = mesh.positions[v * 3] ?? 0;
      const y = mesh.positions[v * 3 + 1] ?? 0;
      return x > 14 && x < 26 && y > 17 && y < 19;
    });
    expect(back.length).toBeGreaterThan(0);
    for (const v of back) {
      if ((mesh.positions[v * 3 + 2] ?? 0) < cutMm) {
        expect(mesh.positions[v * 3 + 2]).toBeCloseTo(6, 5);
        expect(mesh.normals[v * 3 + 2]).toBeGreaterThan(0.9);
      }
    }
  });

  it('writes material, depth and occlusion per vertex', () => {
    const grid = starterNest();
    const { meshes } = meshAll(grid, NEST_SLICE.chunkVoxels);
    const seen = new Set<number>();
    let darkened = 0;
    for (const mesh of meshes.values()) {
      for (let s = 0; s < mesh.soil.length; s += SOIL_BYTES_PER_VERTEX) {
        seen.add(mesh.soil[s] ?? 0);
        if ((mesh.soil[s + 2] ?? 255) < 255) darkened++;
      }
    }
    expect(seen.has(0)).toBe(false);
    // Humus, loam, sand, clay and stone all reach the surface somewhere.
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(darkened).toBeGreaterThan(0);
  });

  it('refuses a window without a chunk', () => {
    const size = 2 * MESH_PAD;
    expect(() =>
      surfaceNets({
        material: new Uint8Array(size * size * size),
        dims: [size, size, size],
        origin: [0, 0, 0],
        voxelMm: 2,
        cutFaceZ: 6,
        smoothIterations: 1,
      }),
    ).toThrow(RangeError);
  });
});
