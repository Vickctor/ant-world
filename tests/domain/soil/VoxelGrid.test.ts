import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { StateHasher } from '@domain/core/StateHasher';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import { AIR, SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { VoxelChangeLog } from '@domain/soil/VoxelChangeLog';
import { VoxelGrid } from '@domain/soil/VoxelGrid';
import { describe, expect, it } from 'vitest';
import { carvedGrid, LOAM, MATERIALS, starterNest } from '../../support/soilFixtures';

describe('VoxelGrid', () => {
  it('copies its materials for a save, and hashes every cell', () => {
    const grid = carvedGrid(5, 4, 3, () => false);
    const copy = grid.copyMaterials();
    const before = new StateHasher().add(grid).digest();
    grid.set(grid.index(4, 3, 2), AIR);
    expect(copy[grid.index(4, 3, 2)]).toBe(LOAM);
    expect(grid.outsideMaterial).toBe(LOAM);
    expect(new StateHasher().add(grid).digest()).not.toBe(before);
  });

  it('indexes x fastest and finds coordinates back', () => {
    const grid = carvedGrid(5, 4, 3, () => false);
    const cell = grid.index(2, 3, 1);
    expect(cell).toBe(2 + 5 * (3 + 4 * 1));
    const out = new Int32Array(3);
    grid.coords(cell, out);
    expect([...out]).toEqual([2, 3, 1]);
  });

  it('changes only through set, and logs each real change', () => {
    const grid = carvedGrid(4, 4, 4, () => false);
    const cell = grid.index(1, 1, 1);
    expect(grid.set(cell, AIR)).toBe(true);
    expect(grid.set(cell, AIR)).toBe(false);
    expect(grid.isSolid(cell)).toBe(false);
    expect(grid.version).toBe(1);
    expect(grid.changes.sequence).toBe(1);
    expect(grid.changes.cellAt(0)).toBe(cell);
    expect(() => grid.set(-1, AIR)).toThrow(RangeError);
  });

  it('is air above the top and in front of the cut face, soil elsewhere outside', () => {
    const grid = carvedGrid(4, 4, 4, () => false);
    expect(grid.materialAt(1, 4, 1)).toBe(AIR);
    expect(grid.materialAt(1, 1, 4)).toBe(AIR);
    expect(grid.materialAt(-1, 1, 1)).toBe(LOAM);
    expect(grid.materialAt(1, -1, 1)).toBe(LOAM);
    expect(grid.materialAt(1, 1, -1)).toBe(LOAM);

    const window = new Uint8Array(6 * 6 * 6);
    grid.copyWindow(-1, -1, -1, 6, 6, 6, window);
    const at = (x: number, y: number, z: number) => window[x + 1 + 6 * (y + 1 + 6 * (z + 1))];
    expect(at(0, 0, 0)).toBe(LOAM);
    expect(at(-1, 0, 0)).toBe(LOAM);
    expect(at(0, 4, 0)).toBe(AIR);
    expect(at(0, 0, 4)).toBe(AIR);
  });

  it('refuses a solid-less outside and mismatched data', () => {
    expect(
      () => new VoxelGrid({ sx: 2, sy: 2, sz: 2, voxelMm: 2 }, new Uint8Array(8), AIR),
    ).toThrow();
    expect(
      () => new VoxelGrid({ sx: 2, sy: 2, sz: 2, voxelMm: 2 }, new Uint8Array(7), LOAM),
    ).toThrow();
  });
});

describe('VoxelChangeLog', () => {
  it('tells a reader that fell too far behind to rebuild', () => {
    const log = new VoxelChangeLog(4);
    for (let i = 0; i < 6; i++) log.record(i);
    expect(log.lost(0)).toBe(true);
    expect(log.lost(2)).toBe(false);
    expect([2, 3, 4, 5].map((s) => log.cellAt(s))).toEqual([2, 3, 4, 5]);
  });
});

describe('ChunkLayout', () => {
  it('cuts the slice into 5 × 4 chunks, the last ones clipped', () => {
    const grid = starterNest();
    const layout = new ChunkLayout(grid, NEST_SLICE.chunkVoxels);
    expect(layout.count).toBe(20);
    const bounds = new Int32Array(6);
    layout.bounds(19, bounds);
    expect([...bounds]).toEqual([128, 96, 0, 22, 4, 6]);
  });

  it('names one chunk for an inner voxel and its neighbours near a border', () => {
    const layout = new ChunkLayout({ sx: 96, sy: 64, sz: 6, voxelMm: 2 }, [32, 32, 6]);
    const out = new Int32Array(27);
    expect(layout.chunksNear(48, 16, 3, 3, out)).toBe(1);
    expect(layout.chunksNear(30, 16, 3, 3, out)).toBe(2);
    expect([...out.slice(0, 2)]).toEqual([0, 1]);
    expect(layout.chunksNear(31, 30, 3, 3, out)).toBe(4);
  });
});

describe('the starting nest', () => {
  it('is layered soil with stones and open tunnels on the cut face', () => {
    const grid = starterNest();
    expect([grid.sx, grid.sy, grid.sz]).toEqual([150, 100, 6]);
    const humus = MATERIALS.idOf('humus');
    const clay = MATERIALS.idOf('clay');
    const stone = MATERIALS.idOf('stone');
    expect(grid.materialAt(5, 99, 0)).toBe(humus);
    expect(grid.materialAt(5, 0, 0)).toBe(clay);
    let stones = 0;
    let open = 0;
    let openBack = 0;
    for (let cell = 0; cell < grid.cellCount; cell++) {
      if (grid.material(cell) === stone) stones++;
    }
    for (let y = 0; y < grid.sy; y++) {
      for (let x = 0; x < grid.sx; x++) {
        if (!grid.isSolid(grid.index(x, y, grid.sz - 1))) open++;
        if (!grid.isSolid(grid.index(x, y, 0))) openBack++;
      }
    }
    expect(stones).toBeGreaterThan(50);
    expect(open).toBeGreaterThan(500);
    expect(openBack).toBe(0);
    // The entrance shaft reaches the top.
    expect(grid.isSolid(grid.index(NEST_SLICE.entranceXVoxel, 99, 5))).toBe(false);
  });

  it('checks the material table', () => {
    expect(() => new SoilMaterialTable([{ ...MATERIALS.get(1), id: 0 }])).toThrow();
    expect(() => MATERIALS.idOf('granite')).toThrow(RangeError);
  });
});
