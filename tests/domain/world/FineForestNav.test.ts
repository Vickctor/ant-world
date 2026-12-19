import { BIG_FOREST } from '@content/blueprints/bigForest';
import { BigForest } from '@domain/world/BigForest';
import { FineForestNav } from '@domain/world/FineForestNav';
import { forestObstacles } from '@domain/world/forestGround';
import { describe, expect, it } from 'vitest';

const forest = new BigForest(BIG_FOREST);
const obstacles = forestObstacles(forest);
const anchor = new Float32Array(6);

/** A region with a stone in it, and its corner. */
function stoneRegion() {
  const stone = forest.layout.stones.find((s) => Math.abs(s.x) > 2_000 && Math.abs(s.z) > 2_000);
  if (!stone) throw new Error('no stone');
  const x0 = Math.floor(stone.x / 500) * 500;
  const z0 = Math.floor(stone.z / 500) * 500;
  const region = (x0 + 10_000) / 500 + ((z0 + 10_000) / 500) * 40;
  return { stone, x0, z0, region };
}

describe('FineForestNav (M7-02c2c2)', () => {
  it('lays 5 mm cells over a 50 cm region, all blocked until loaded', () => {
    const nav = new FineForestNav(forest, 5, 1.5);
    expect(nav.side).toBe(100);
    expect(nav.region).toBe(-1);
    expect(nav.isWalkable(5_050)).toBe(false);
  });

  it('blocks a stone’s cells, not the cells beside it, and anchors on the rolling ground', () => {
    const { stone, x0, z0, region } = stoneRegion();
    const nav = new FineForestNav(forest, 5, 1.5);
    nav.load(region, x0, z0, obstacles);
    expect(nav.region).toBe(region);
    expect(nav.isWalkable(nav.cellAt(stone.x, stone.z))).toBe(false);
    const beside = nav.nearestWalkable(stone.x + stone.radiusMm + 6, stone.z, 0);
    expect(beside).toBeGreaterThanOrEqual(0);
    nav.anchor(beside, anchor, 0);
    expect(anchor[1]).toBeCloseTo(forest.heightAt(anchor[0] ?? 0, anchor[2] ?? 0), 3);
    // The stone stands between the cells on either side: no straight line through it.
    const west = nav.nearestWalkable(stone.x - stone.radiusMm - 6, stone.z, 0);
    if (west >= 0 && beside >= 0) expect(nav.lineOfSight(west, beside)).toBe(false);
  });

  it('numbers its connected parts, and a reload changes its version', () => {
    const { x0, z0, region } = stoneRegion();
    const nav = new FineForestNav(forest, 5, 1.5);
    nav.load(region, x0, z0, obstacles);
    const version = nav.version;
    const a = nav.nearestWalkable(x0 + 20, z0 + 20, 4);
    expect(nav.componentOf(a)).toBeGreaterThanOrEqual(0);
    nav.unload();
    expect(nav.version).toBeGreaterThan(version);
    expect(nav.componentOf(a)).toBe(-1);
    expect(nav.region).toBe(-1);
  });
});
