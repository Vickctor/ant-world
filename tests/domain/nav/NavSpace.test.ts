import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { MAX_NEIGHBORS } from '@domain/nav/NavGraph';
import { NavSpace } from '@domain/nav/NavSpace';
import { AIR } from '@domain/soil/SoilMaterial';
import { describe, expect, it } from 'vitest';
import { carvedGrid, MATERIALS, starterNest } from '../../support/soilFixtures';

/** A straight tunnel along x: air at y 2–4, z 1–3 in a 12 × 7 × 5 block. */
function tunnel() {
  return carvedGrid(
    12,
    7,
    5,
    (x, y, z) => x >= 1 && x <= 10 && y >= 2 && y <= 4 && z >= 1 && z <= 3,
  );
}

describe('NavSpace', () => {
  it('walks on air with soil on a face, so every air voxel of a narrow tunnel', () => {
    const grid = tunnel();
    const nav = new NavSpace(grid);
    // Air cells: 10 × 3 × 3 = 90; only the centre line (y 3, z 2) has no soil face.
    expect(nav.walkableCount).toBe(90 - 10 + 2);
    expect(nav.isWalkable(grid.index(5, 3, 2))).toBe(false);
    expect(nav.isWalkable(grid.index(1, 3, 2))).toBe(true);
    expect(nav.isWalkable(grid.index(5, 2, 1))).toBe(true);
    expect(nav.isWalkable(grid.index(0, 3, 2))).toBe(false);
  });

  it('anchors floor cells on the floor facing up and ceiling cells facing down', () => {
    const grid = tunnel();
    const nav = new NavSpace(grid);
    const out = new Float32Array(6);
    nav.anchor(grid.index(5, 2, 2), out, 0);
    expect(out[1]).toBeCloseTo(4, 5);
    expect(out[4]).toBeCloseTo(1, 5);
    nav.anchor(grid.index(5, 4, 2), out, 0);
    expect(out[1]).toBeCloseTo(10, 5);
    expect(out[4]).toBeCloseTo(-1, 5);
    // A wall cell: the wall is on the −z side, so up points to +z.
    nav.anchor(grid.index(5, 3, 1), out, 0);
    expect(out[5]).toBeCloseTo(1, 5);
  });

  it('steps along edges around a corner but not through solid soil', () => {
    const grid = tunnel();
    const nav = new NavSpace(grid);
    const cells = new Int32Array(MAX_NEIGHBORS);
    const costs = new Uint8Array(MAX_NEIGHBORS);
    const floor = grid.index(5, 2, 2);
    const n = nav.neighbors(floor, cells, costs);
    const found = new Set(Array.from(cells.subarray(0, n)));
    expect(found.has(grid.index(6, 2, 2))).toBe(true);
    expect(found.has(grid.index(5, 2, 1))).toBe(true);
    expect(found.has(grid.index(6, 2, 1))).toBe(true);
    expect(found.has(grid.index(5, 3, 2))).toBe(false);
    expect(found.has(grid.index(5, 1, 2))).toBe(false);
  });

  it('follows digging through the change log, locally', () => {
    const grid = tunnel();
    const nav = new NavSpace(grid);
    const before = nav.walkableCount;
    const below = grid.index(5, 1, 2);
    const floor = grid.index(5, 2, 2);
    expect(nav.sync()).toBe(false);
    grid.set(below, AIR);
    expect(nav.sync()).toBe(true);
    expect(nav.version).toBe(1);
    // The new hollow is walkable; the cell above it lost its only soil face.
    expect(nav.isWalkable(below)).toBe(true);
    expect(nav.isWalkable(floor)).toBe(false);
    expect(nav.walkableCount).toBe(before);
  });

  it('updates only around a change, yet ends where a full rebuild would', () => {
    const grid = starterNest();
    const nav = new NavSpace(grid);
    for (let i = 0; i < 12; i++) {
      for (let z = 3; z < grid.sz; z++) grid.set(grid.index(30 + 3 * i, 60 + (i % 4), z), AIR);
      nav.sync();
    }
    grid.set(grid.index(76, 98, 5), MATERIALS.idOf('clay'));
    nav.sync();
    const fresh = new NavSpace(grid);
    expect(nav.walkableCount).toBe(fresh.walkableCount);
    expect(Array.from(nav.adjacency.masks)).toEqual(Array.from(fresh.adjacency.masks));
  });

  it('opens the starter nest from the entrance to its deepest chamber', () => {
    const grid = starterNest();
    const nav = new NavSpace(grid);
    expect(nav.walkableCount).toBeGreaterThan(1_200);
    const top = nav.nearestWalkable(NEST_SLICE.entranceXVoxel, grid.sy - 1, grid.sz - 1, 2);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(nav.nearestWalkable(0, 0, 0, 1)).toBe(-1);
  });
});
