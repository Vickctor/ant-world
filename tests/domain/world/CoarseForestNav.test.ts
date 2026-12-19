import { BIG_FOREST } from '@content/blueprints/bigForest';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import { describe, expect, it } from 'vitest';

const forest = new BigForest(BIG_FOREST);
const nav = new CoarseForestNav(forest, 1.5);
const anchor = new Float32Array(6);

describe('CoarseForestNav (M7-02c2)', () => {
  it('covers the 20 m forest in 10 cm cells', () => {
    expect(nav.side).toBe(200);
    expect(nav.cellMm).toBe(100);
  });

  it('leaves out the fine 2 m forest and the outer edge', () => {
    expect(nav.isWalkable(nav.cellAt(0, 0))).toBe(false);
    expect(nav.isWalkable(nav.cellAt(950, -950))).toBe(false);
    expect(nav.isWalkable(nav.cellAt(-9_990, 0))).toBe(false);
  });

  it('blocks where a tree stands, and most of the forest is walkable', () => {
    const tree = forest.layout.trees[0];
    if (!tree) throw new Error('no tree');
    expect(nav.isWalkable(nav.cellAt(tree.x, tree.z))).toBe(false);
    let open = 0;
    for (let c = 0; c < nav.cellCount; c++) if (nav.isWalkable(c)) open++;
    expect(open / nav.cellCount).toBeGreaterThan(0.6);
  });

  it('anchors a cell on the rolling ground, with an upward normal', () => {
    const cell = nav.nearestWalkable(4_000, 3_000, 3);
    expect(cell).toBeGreaterThanOrEqual(0);
    nav.anchor(cell, anchor, 0);
    expect(anchor[1]).toBeCloseTo(forest.heightAt(anchor[0] ?? 0, anchor[2] ?? 0), 3);
    expect(anchor[4]).toBeGreaterThan(0.9);
  });

  it('reaches round the fine forest from one side to the other', () => {
    const from = nav.nearestWalkable(1_050, 0, 3);
    const to = nav.nearestWalkable(-1_050, 0, 3);
    const seen = new Uint8Array(nav.cellCount);
    const queue = [from];
    seen[from] = 1;
    const cells = new Int32Array(8);
    const costs = new Uint8Array(8);
    while (queue.length > 0 && !seen[to]) {
      const c = queue.pop() ?? 0;
      const n = nav.neighbors(c, cells, costs);
      for (let k = 0; k < n; k++) {
        const next = cells[k] ?? 0;
        if (!seen[next]) {
          seen[next] = 1;
          queue.push(next);
        }
      }
    }
    expect(seen[to]).toBe(1);
  });

  it('opens a way out just inside the fine forest’s edge, joined to the coarse cell beyond (M7-02c2c2)', () => {
    const open = new CoarseForestNav(forest, 1.5, [{ x: 950, z: 50 }]);
    const exit = open.cellAt(950, 50);
    expect(open.isWalkable(exit)).toBe(true);
    expect(open.isWalkable(open.cellAt(950, 150))).toBe(false);
    const cells = new Int32Array(8);
    const costs = new Uint8Array(8);
    const n = open.neighbors(exit, cells, costs);
    expect(Array.from(cells.subarray(0, n))).toContain(open.cellAt(1_050, 50));
  });
});
