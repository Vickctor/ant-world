import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import { ANCHOR_FLOATS, MAX_NEIGHBORS } from '@domain/nav/NavGraph';
import { PLANT_LANES, PlantNav } from '@domain/world/PlantNav';
import { PlantStem } from '@domain/world/PlantStem';
import { describe, expect, it } from 'vitest';

function nav(): PlantNav {
  const stem = new PlantStem(
    { kind: 'dandelion', x: 0, z: 0, radiusMm: 48, yaw: 0 },
    PLANT_SHAPES.dandelion,
    { heightAt: () => 0, normalAt: (_x, _z, out, offset = 0) => out.set([0, 1, 0], offset) },
    0,
    { x: -52, y: 0, z: 0 },
  );
  return new PlantNav(stem);
}

function neighbors(graph: PlantNav, cell: number): number[] {
  const cells = new Int32Array(MAX_NEIGHBORS);
  const costs = new Uint8Array(MAX_NEIGHBORS);
  const n = graph.neighbors(cell, cells, costs);
  return Array.from(cells.slice(0, n)).sort((a, b) => a - b);
}

describe('PlantNav', () => {
  it('lays rows of four lanes up the way, every cell walkable', () => {
    const graph = nav();
    expect(graph.cellCount).toBe(graph.rows * PLANT_LANES);
    expect(graph.rows).toBeGreaterThan(40);
    for (let cell = 0; cell < graph.cellCount; cell++) expect(graph.isWalkable(cell)).toBe(true);
    expect(graph.isWalkable(graph.cellCount)).toBe(false);
    expect(graph.rowOf(graph.footCell)).toBe(0);
  });

  it('joins lanes side by side on the leaf, and round the stalk', () => {
    const graph = nav();
    // On the ground at the foot: up, and the lanes beside it.
    expect(neighbors(graph, 0)).toEqual([1, PLANT_LANES]);
    // The top row's first lane is on the stalk: round to the last lane too.
    const top = (graph.rows - 1) * PLANT_LANES;
    expect(neighbors(graph, top)).toEqual([top - PLANT_LANES, top + 1, top + PLANT_LANES - 1]);
  });

  it('reaches every cell from the foot', () => {
    const graph = nav();
    const seen = new Set([graph.footCell]);
    const queue = [graph.footCell];
    while (queue.length > 0) {
      for (const next of neighbors(graph, queue.shift() ?? 0)) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    expect(seen.size).toBe(graph.cellCount);
  });

  it('puts the aphid cells on the stalk, where the aphids are', () => {
    const graph = nav();
    const anchor = new Float32Array(ANCHOR_FLOATS);
    expect(graph.aphidCells.length).toBeGreaterThan(40);
    for (const cell of graph.aphidCells) {
      graph.anchor(cell, anchor, 0);
      expect(anchor[1]).toBeGreaterThan(PLANT_SHAPES.dandelion.aphidsMm[0] - 1);
      expect(anchor[1]).toBeLessThan(PLANT_SHAPES.dandelion.aphidsMm[1] + 1);
    }
  });

  it('keeps every step short, so ants walk from cell to cell', () => {
    const graph = nav();
    const a = new Float32Array(ANCHOR_FLOATS);
    const b = new Float32Array(ANCHOR_FLOATS);
    for (let cell = 0; cell < graph.cellCount; cell++) {
      graph.anchor(cell, a, 0);
      for (const next of neighbors(graph, cell)) {
        graph.anchor(next, b, 0);
        const d = Math.hypot(
          (a[0] ?? 0) - (b[0] ?? 0),
          (a[1] ?? 0) - (b[1] ?? 0),
          (a[2] ?? 0) - (b[2] ?? 0),
        );
        expect(d).toBeLessThan(4);
      }
    }
  });
});
