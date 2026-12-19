import { AWAY_BALANCE } from '@content/balance/away';
import { LABOR_BALANCE } from '@content/balance/labor';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { AwayExploring } from '@domain/labor/away/AwayExploring';
import { ColonyProjects } from '@domain/projects/ColonyProjects';
import { ForestRegions } from '@domain/world/ForestRegions';
import { describe, expect, it } from 'vitest';

/** Exploring the 20 m forest while away (M7-02c2b, ADR-0098). */
const BALANCE = { ...AWAY_BALANCE.explore, reach: LABOR_BALANCE.scout.reach };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function colony(workers: number) {
  return { workers, projects: new ColonyProjects() };
}

/** `scouts` exploring for `hours` in one-minute steps; the regions known after. */
function explored(scouts: number, workers: number, hours: number): ForestRegions {
  const regions = new ForestRegions(BIG_FOREST);
  const exploring = new AwayExploring(BALANCE, { x: 0, z: 0 });
  for (let m = 0; m < hours * 60; m++) exploring.explore(regions, scouts, MINUTE, colony(workers));
  return regions;
}

function farthest(regions: ForestRegions): number {
  const middle = new Float64Array(2);
  let most = 0;
  for (let k = 0; k < regions.side * regions.side; k++) {
    if (regions.isInner(k) || !regions.explored(k)) continue;
    regions.middle(k, middle);
    most = Math.max(most, Math.hypot(middle[0] ?? 0, middle[1] ?? 0));
  }
  return most;
}

describe('AwayExploring', () => {
  it('knows the regions by the fine forest within hours, never past the scouts’ reach', () => {
    const few = explored(4, 12, 6);
    expect(few.count).toBeGreaterThan(5);
    expect(farthest(few)).toBeLessThanOrEqual(1_500);
  });

  it('knows more, and farther, with more scouts and workers', () => {
    const few = explored(4, 12, 6);
    const many = explored(40, 300, 6);
    expect(many.count).toBeGreaterThan(2 * few.count);
    expect(farthest(many)).toBeGreaterThan(farthest(few) + 500);
  });

  it('comes to the same regions however the time is cut', () => {
    const minutes = explored(10, 100, 2);
    const regions = new ForestRegions(BIG_FOREST);
    const exploring = new AwayExploring(BALANCE, { x: 0, z: 0 });
    for (let h = 0; h < 4; h++) exploring.explore(regions, 10, HOUR / 2, colony(100));
    expect(regions.pack()).toBe(minutes.pack());
  });

  it('does nothing without scouts or without the forest', () => {
    const regions = new ForestRegions(BIG_FOREST);
    const exploring = new AwayExploring(BALANCE, { x: 0, z: 0 });
    expect(exploring.explore(regions, 0, HOUR, colony(100))).toBe(0);
    expect(exploring.explore(null, 10, HOUR, colony(100))).toBe(0);
    expect(regions.count).toBe(0);
  });
});
