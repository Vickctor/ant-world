import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { DistanceField } from '@domain/nav/DistanceField';
import { MAX_NEIGHBORS, type NavGraph, STEP_STRAIGHT, UNREACHABLE } from '@domain/nav/NavGraph';
import { NavSpace } from '@domain/nav/NavSpace';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { carvedGrid, starterNest } from '../../support/soilFixtures';

/** Textbook Dijkstra with a linear scan: slow, obviously right. */
function reference(graph: NavGraph, goal: number): Uint16Array {
  const dist = new Uint16Array(graph.cellCount).fill(UNREACHABLE);
  const done = new Uint8Array(graph.cellCount);
  const open = new Set<number>([goal]);
  const cells = new Int32Array(MAX_NEIGHBORS);
  const costs = new Uint8Array(MAX_NEIGHBORS);
  dist[goal] = 0;
  while (open.size > 0) {
    let cell = -1;
    for (const c of open) if (cell < 0 || (dist[c] ?? 0) < (dist[cell] ?? 0)) cell = c;
    open.delete(cell);
    done[cell] = 1;
    const n = graph.neighbors(cell, cells, costs);
    for (let i = 0; i < n; i++) {
      const next = cells[i] ?? 0;
      const d = (dist[cell] ?? 0) + (costs[i] ?? 0);
      if (done[next] === 0 && d < (dist[next] ?? UNREACHABLE)) {
        dist[next] = d;
        open.add(next);
      }
    }
  }
  return dist;
}

describe('DistanceField', () => {
  it('matches a textbook Dijkstra on both kinds of graph', () => {
    const grid = starterNest();
    const nest = new NavSpace(grid);
    const goal = nest.nearestWalkable(NEST_SLICE.entranceXVoxel, grid.sy - 1, grid.sz - 1, 2);
    const field = new DistanceField(nest.cellCount);
    field.reset(nest, goal);
    field.complete();
    expect(Array.from(field.dist)).toEqual(Array.from(reference(nest, goal)));

    const surface = new SurfaceNav(
      new SurfaceTerrain(30, 5, new Float32Array(31 * 31)),
      5,
      [{ x: 10, z: -5, radius: 18 }],
      1.5,
    );
    const target = surface.cellAt(30, 30);
    const flat = new DistanceField(surface.cellCount);
    flat.reset(surface, target);
    flat.complete();
    expect(Array.from(flat.dist)).toEqual(Array.from(reference(surface, target)));
  });

  it('counts straight steps along a corridor and leaves cut-off cells unreachable', () => {
    // Two corridors one voxel high, cut off from each other.
    const grid = carvedGrid(
      14,
      5,
      3,
      (x, y, z) => z === 1 && y === 1 && x >= 1 && (x <= 6 || x >= 8) && x <= 12,
    );
    const nav = new NavSpace(grid);
    const field = new DistanceField(nav.cellCount);
    field.reset(nav, grid.index(1, 1, 1));
    expect(field.get(grid.index(1, 1, 1))).toBe(0);
    expect(field.get(grid.index(6, 1, 1))).toBe(5 * STEP_STRAIGHT);
    expect(field.get(grid.index(9, 1, 1))).toBe(UNREACHABLE);
    expect(field.navVersion).toBe(nav.version);
  });

  it('gives an empty field for a goal that is not walkable', () => {
    const grid = carvedGrid(4, 4, 4, () => false);
    const nav = new NavSpace(grid);
    const field = new DistanceField(nav.cellCount);
    field.reset(nav, 0);
    expect(field.get(0)).toBe(UNREACHABLE);
  });

  it('answers every cell as the whole build does, searching only as far as asked', () => {
    const surface = new SurfaceNav(
      new SurfaceTerrain(60, 5, new Float32Array(61 * 61)),
      5,
      [
        { x: 10, z: -5, radius: 18 },
        { x: -60, z: 40, radius: 30 },
      ],
      1.5,
    );
    const goal = surface.cellAt(0, 0);
    const whole = new DistanceField(surface.cellCount);
    whole.reset(surface, goal);
    whole.complete();
    const lazy = new DistanceField(surface.cellCount);
    lazy.reset(surface, goal);
    const near = surface.cellAt(15, 15);
    expect(lazy.get(near)).toBe(whole.get(near));
    // The far corner is not searched yet.
    expect(lazy.dist[surface.cellAt(140, 140)]).toBe(UNREACHABLE);
    // Asked in any order, every cell gets the whole build's answer.
    for (let cell = surface.cellCount - 1; cell >= 0; cell -= 7) {
      expect(lazy.get(cell)).toBe(whole.get(cell));
    }
  });

  it('reaches every chamber of the starter nest from the entrance', () => {
    const grid = starterNest();
    const nav = new NavSpace(grid);
    const goal = nav.nearestWalkable(NEST_SLICE.entranceXVoxel, grid.sy - 1, grid.sz - 1, 2);
    const field = new DistanceField(nav.cellCount);
    field.reset(nav, goal);
    let reached = 0;
    let walkable = 0;
    for (let cell = 0; cell < nav.cellCount; cell++) {
      if (!nav.isWalkable(cell)) continue;
      walkable++;
      if (field.get(cell) < UNREACHABLE) reached++;
    }
    expect(reached).toBe(walkable);
  });
});
