import { FOOD_BALANCE } from '@content/balance/food';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { FOREST } from '@content/blueprints/forest';
import { SeededRng } from '@domain/core/SeededRng';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import { ExploredBand } from '@domain/world/ExploredBand';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { ForestRegions } from '@domain/world/ForestRegions';
import { FOOD_IDS_PER_SLOT } from '@domain/world/foodSlots';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

/** Food in the 20 m forest round the explored regions (M7-02c2b, ADR-0098). */
const SLOT = 2_995_000;
const BALANCE = FOOD_BALANCE.far ?? { chance: 2, fullRegions: 24, bandMm: 1000, tries: 8 };
const forest = new BigForest(BIG_FOREST);
const nav = new CoarseForestNav(forest, 1.5);
const band = new ExploredBand(nav, BALANCE, forest.innerHalfMm);
const ground = new GardenGround(FOREST);

/** Regions known along the east edge of the fine forest, `n` of them. */
function eastRegions(n: number): ForestRegions {
  const regions = new ForestRegions(BIG_FOREST);
  for (let k = 0; k < n; k++)
    regions.walk(1_100 + 500 * (k % 3), -1_000 + 500 * Math.floor(k / 3), 0);
  return regions;
}

describe('ExploredBand', () => {
  it('drops nothing while no region beyond the fine forest is known, more with more', () => {
    expect(band.strength(new ForestRegions(BIG_FOREST))).toBe(0);
    expect(band.strength(eastRegions(6))).toBeCloseTo(6 / BALANCE.fullRegions);
    expect(band.strength(eastRegions(30))).toBe(1);
  });

  it('puts food within a metre of the known regions, on free ground beyond the fine forest', () => {
    const regions = eastRegions(6);
    const rng = new SeededRng(5);
    const middle = new Float64Array(2);
    for (let t = 0; t < 200; t++) {
      const spot = band.spot(rng, regions);
      if (!spot) continue;
      expect(Math.max(Math.abs(spot.x), Math.abs(spot.z))).toBeGreaterThanOrEqual(1_000);
      expect(nav.nearestWalkable(spot.x, spot.z, 0)).toBeGreaterThanOrEqual(0);
      let nearest = Number.POSITIVE_INFINITY;
      for (let k = 0; k < regions.side * regions.side; k++) {
        if (regions.isInner(k) || !regions.explored(k)) continue;
        regions.middle(k, middle);
        const dx = Math.abs(spot.x - (middle[0] ?? 0));
        const dz = Math.abs(spot.z - (middle[1] ?? 0));
        nearest = Math.min(nearest, Math.max(dx, dz));
      }
      expect(nearest).toBeLessThanOrEqual(250 + BALANCE.bandMm);
    }
  });
});

describe('FoodSpawner.drawFar', () => {
  const spawner = new FoodSpawner(42, ground, FOOD_BALANCE, null, undefined, band);

  it('draws nothing without known regions or without the band', () => {
    const none = new ForestRegions(BIG_FOREST);
    for (let slot = SLOT; slot < SLOT + 200; slot++) expect(spawner.drawFar(slot, none)).toBeNull();
    const plain = new FoodSpawner(42, ground, FOOD_BALANCE);
    expect(plain.drawFar(SLOT, eastRegions(30))).toBeNull();
  });

  it('draws the same piece for a slot whenever asked, on an id of its own', () => {
    const regions = eastRegions(30);
    const items = [];
    for (let slot = SLOT; slot < SLOT + 400; slot++) {
      const item = spawner.drawFar(slot, regions);
      if (item) items.push(item);
    }
    // At full strength twice the clearing's chance: about one slot in two.
    expect(items.length).toBeGreaterThan(120);
    expect(items.length).toBeLessThan(300);
    const first = items[0];
    if (!first) throw new Error('no far food');
    expect(first.id % FOOD_IDS_PER_SLOT).toBe(3);
    const slot = Math.floor(first.id / FOOD_IDS_PER_SLOT);
    expect(spawner.drawFar(slot, regions)?.data()).toEqual(first.data());
    // The clearing's and the fine forest's food stay what they were.
    const plain = new FoodSpawner(42, ground, FOOD_BALANCE);
    expect(spawner.draw(slot)?.data()).toEqual(plain.draw(slot)?.data());
    expect(spawner.drawForest(slot)?.data()).toEqual(plain.drawForest(slot)?.data());
  });

  it('brings nothing in rain', () => {
    const regions = eastRegions(30);
    const rain = { raining: true, afterRain: false };
    const wet = new FoodSpawner(42, ground, FOOD_BALANCE, null, undefined, band);
    // Without a rain balance rain stops nothing; with one, it stops the far food too.
    const raining = new FoodSpawner(
      42,
      ground,
      FOOD_BALANCE,
      {
        drops: { chance: 0, perSlot: 1 },
        puddles: { chance: 0 },
        afterRain: { hours: 1, insectWeight: 1 },
      },
      undefined,
      band,
    );
    let dry = 0;
    for (let slot = SLOT; slot < SLOT + 50; slot++) {
      if (wet.drawFar(slot, regions, rain)) dry++;
      expect(raining.drawFar(slot, regions, rain)).toBeNull();
    }
    expect(dry).toBeGreaterThan(0);
  });
});
