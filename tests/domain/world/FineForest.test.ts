import { BIG_FOREST } from '@content/blueprints/bigForest';
import { StateHasher } from '@domain/core/StateHasher';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import { FineForest } from '@domain/world/FineForest';
import { describe, expect, it } from 'vitest';

const forest = new BigForest(BIG_FOREST);
const coarse = new CoarseForestNav(forest, 1.5);
const FAR = 4;
const FIRST = 5;
const anchor = new Float32Array(6);

function fineForest(slots = 2, idleMs = 1_000) {
  const fine = new FineForest(forest, { region: FAR, nav: coarse }, FIRST, 5, 1.5, {
    slots,
    idleMs,
  });
  const forgotten: number[] = [];
  fine.bind((region) => forgotten.push(region));
  return { fine, forgotten };
}

const hashOf = (fine: FineForest) => new StateHasher().add(fine).digest();
const goal = { region: 0, cell: 0 };

describe('FineForest (M7-02c2c2)', () => {
  it('lends a fine grid to the region of a goal out in the forest, the same one again', () => {
    const { fine, forgotten } = fineForest();
    expect(fine.refine(3_120, 2_210, goal)).toBe(true);
    expect(goal.region).toBe(FIRST);
    const nav = fine.slots[0];
    expect(nav?.isWalkable(goal.cell)).toBe(true);
    expect(forgotten).toEqual([FIRST]);
    expect(fine.refine(3_300, 2_400, goal)).toBe(true);
    expect(goal.region).toBe(FIRST);
    expect(fine.save().filter((s) => s.region >= 0)).toHaveLength(1);
  });

  it('keeps the coarse goal in the fine forest and when every grid is lent', () => {
    const { fine } = fineForest(1);
    expect(fine.refine(300, 300, goal)).toBe(false);
    expect(fine.refine(3_120, 2_210, goal)).toBe(true);
    expect(fine.refine(-4_120, 2_210, goal)).toBe(false);
  });

  it('lets a region go once no ant has been in it or walked to it for its idle time', () => {
    const { fine, forgotten } = fineForest(2, 1_000);
    fine.sweep(0, new Uint8Array(0), new Uint8Array(0), 0);
    fine.refine(3_120, 2_210, goal);
    const regions = Uint8Array.of(FIRST);
    const goals = Uint8Array.of(FAR);
    fine.sweep(900, regions, goals, 1);
    fine.sweep(1_800, regions, goals, 1);
    expect(fine.slots[0]?.region).toBeGreaterThanOrEqual(0);
    fine.sweep(2_900, Uint8Array.of(FAR), goals, 1);
    expect(fine.slots[0]?.region).toBe(-1);
    expect(forgotten).toEqual([FIRST, FIRST]);
  });

  it('joins a region to the coarse grid where a coarse cell’s middle meets a fine cell’s', () => {
    const { fine } = fineForest();
    fine.refine(3_120, 2_210, goal);
    const nav = fine.slots[0];
    if (!nav) throw new Error('no slot');
    const from = coarse.nearestWalkable(3_900, 2_210, 2);
    coarse.anchor(from, anchor, 0);
    const ant = { cell: from, goal: goal.cell, x: anchor[0] ?? 0, z: anchor[2] ?? 0 };
    const way = fine.entry(FIRST, ant);
    if (!way) throw new Error('no way in');
    expect(way.here.region).toBe(FAR);
    expect(way.there.region).toBe(FIRST);
    coarse.anchor(way.here.cell, anchor, 0);
    const [cx, cz] = [anchor[0] ?? 0, anchor[2] ?? 0];
    nav.anchor(way.there.cell, anchor, 0);
    expect(Math.hypot((anchor[0] ?? 0) - cx, (anchor[2] ?? 0) - cz)).toBeLessThan(8);
    // Out again, towards the nest: a way on the region's edge, onto the coarse grid.
    const out = fine.exit(FIRST, goal.cell, 0, 0);
    expect(out.here.region).toBe(FIRST);
    expect(out.there.region).toBe(FAR);
    expect(coarse.isWalkable(out.there.cell)).toBe(true);
  });

  it('steps an ant standing on the region straight onto the fine cell beneath it', () => {
    const { fine } = fineForest();
    fine.refine(3_120, 2_210, goal);
    const at = coarse.nearestWalkable(3_150, 2_150, 1);
    coarse.anchor(at, anchor, 0);
    const way = fine.entry(FIRST, {
      cell: at,
      goal: goal.cell,
      x: anchor[0] ?? 0,
      z: anchor[2] ?? 0,
    });
    expect(way?.here.cell).toBe(at);
    expect(way?.there.region).toBe(FIRST);
  });

  it('puts the lent grids back from the save as they were', () => {
    const { fine } = fineForest();
    fine.sweep(500, new Uint8Array(0), new Uint8Array(0), 0);
    fine.refine(-4_120, 2_210, goal);
    fine.refine(3_120, 2_210, goal);
    const back = fineForest().fine;
    back.restore(fine.save());
    expect(back.save()).toEqual(fine.save());
    expect(hashOf(back)).toBe(hashOf(fine));
    expect(back.slots[1]?.componentOf(goal.cell)).toBe(fine.slots[1]?.componentOf(goal.cell));
  });
});
