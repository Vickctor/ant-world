import { PREY_BALANCE } from '@content/balance/prey';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { SeededRng } from '@domain/core/SeededRng';
import { PreyGround } from '@domain/prey/PreyGround';
import { FAR_PREY_PLACE, PREY_IDS_PER_SLOT, PreyVisits } from '@domain/prey/PreyVisits';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import { ExploredBand } from '@domain/world/ExploredBand';
import { ForestRegions } from '@domain/world/ForestRegions';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

/** The 20 m forest's insects (M7-02c2c1, ADR-0099). */
const forest = new BigForest(BIG_FOREST);
const nav = new CoarseForestNav(forest, 1.5);
const BAND = PREY_BALANCE.far ?? { chance: 0.8, fullRegions: 24, bandMm: 1000, tries: 8 };
const band = new ExploredBand(nav, BAND, forest.innerHalfMm);
const surface = new SurfaceNav(new SurfaceTerrain(100, 5, new Float32Array(101 ** 2)), 5, [], 0);
const visits = new PreyVisits(42, surface, 250, PREY_BALANCE, { band, cells: nav });
const SLOT0 = 400_000;
const shape = { ...PREY_BALANCE.ground, entrance: { x: 0, z: 0 } };
const far = new PreyGround(4, nav, { ...shape, halfMm: forest.halfMm, holeHalfMm: 1_000 });

function known(n: number): ForestRegions {
  const regions = new ForestRegions(BIG_FOREST);
  for (let k = 0; k < n; k++)
    regions.walk(-1_250 - 500 * (k % 4), -1_000 + 500 * Math.floor(k / 4), 0);
  return regions;
}

describe('PreyVisits.drawFar', () => {
  it('brings none while no region beyond the fine forest is known', () => {
    const none = new ForestRegions(BIG_FOREST);
    for (let slot = SLOT0; slot < SLOT0 + 100; slot++) {
      expect(visits.drawFar(slot, none, 0)).toBeNull();
    }
    expect(new PreyVisits(42, surface, 250, PREY_BALANCE).drawFar(SLOT0, known(30), 0)).toBeNull();
  });

  it('brings one now and then, with the slot’s own, on an id of its own, in and out by free coarse cells', () => {
    const regions = known(30);
    let came = 0;
    for (let slot = SLOT0; slot < SLOT0 + 400; slot++) {
      const arrivesAt = slot * PREY_BALANCE.slotMs;
      const visit = visits.drawFar(slot, regions, arrivesAt);
      if (!visit) continue;
      came++;
      expect(visit).toEqual(visits.drawFar(slot, regions, arrivesAt));
      expect(visit.id).toBe(slot * PREY_IDS_PER_SLOT + FAR_PREY_PLACE);
      expect(visit.arrivesAt).toBe(arrivesAt);
      expect(visit.plant).toBe(-1);
      for (const cell of [visit.entryCell, visit.exitCell]) {
        expect(nav.isWalkable(cell)).toBe(true);
        const { x, z } = nav.centreOf(cell);
        expect(Math.max(Math.abs(x), Math.abs(z))).toBeGreaterThanOrEqual(950);
      }
    }
    // At full strength about four slots in five.
    expect(came).toBeGreaterThan(260);
    expect(came).toBeLessThan(360);
  });
});

describe('PreyGround in the 20 m forest', () => {
  it('keeps out of the fine forest as out of the forest’s edge, and turns out of the hole', () => {
    expect(far.atEdge(0, 0)).toBe(true);
    expect(far.atEdge(1_000, 0)).toBe(true);
    expect(far.atEdge(2_000, 0)).toBe(false);
    expect(far.atEdge(forest.halfMm, 0)).toBe(true);
    const out = far.inward(1_050, 100);
    expect(Math.hypot(out.x, out.z)).toBeGreaterThan(2_000);
    expect(far.inward(9_000, 0)).toEqual({ x: 0, z: 0 });
  });

  it('puts one back after an absence on free ground near its way in', () => {
    const entry = nav.nearestWalkable(-2_000, 500, 3);
    const rng = new SeededRng(3);
    for (let k = 0; k < 50; k++) {
      const cell = far.anywhere(rng, entry);
      const at = nav.centreOf(cell);
      const from = nav.centreOf(entry);
      expect(nav.isWalkable(cell)).toBe(true);
      expect(Math.max(Math.abs(at.x - from.x), Math.abs(at.z - from.z))).toBeLessThanOrEqual(1_700);
      expect(far.atEdge(at.x, at.z)).toBe(false);
    }
  });
});
