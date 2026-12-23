import { FOOD_BALANCE } from '@content/balance/food';
import { FOREST } from '@content/blueprints/forest';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FOREST_AREAS, type ForestArea } from '@domain/world/ForestAreas';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(FOREST);
const areas = ground.areas;
if (!areas) throw new Error('The forest has areas');

/** The share of each area over the ground out to `halfMm`, off the clearing. */
function shares(halfMm: number): Record<ForestArea, number> {
  const out = { plain: 0, ferny: 0, mossy: 0, flowery: 0 };
  let n = 0;
  for (let x = -halfMm + 25; x < halfMm; x += 50) {
    for (let z = -halfMm + 25; z < halfMm; z += 50) {
      if (!ground.inForest(x, z)) continue;
      out[areas?.at(x, z) ?? 'plain'] += 1;
      n++;
    }
  }
  for (const area of FOREST_AREAS) out[area] /= n;
  return out;
}

describe('ForestAreas (M7-04)', () => {
  it('leaves the clearing plain, and has every kind in the 2 m forest and beyond', () => {
    for (let x = -200; x <= 200; x += 20) {
      for (let z = -200; z <= 200; z += 20) {
        if (!ground.inForest(x, z)) expect(areas.paceAt(x, z)).toBe(1);
      }
    }
    for (const half of [1_000, 10_000]) {
      const share = shares(half);
      expect(share.plain).toBeGreaterThan(0.3);
      for (const area of ['ferny', 'mossy', 'flowery'] as const) {
        expect(share[area]).toBeGreaterThan(0.05);
        expect(share[area]).toBeLessThan(0.35);
      }
    }
  });

  it('is the same in every game, and none on a garden without a forest', () => {
    const again = new GardenGround(FOREST).areas;
    for (let x = -900; x < 900; x += 130) expect(again?.at(x, 700)).toBe(areas.at(x, 700));
    expect(new GardenGround(GARDEN_PATCH).areas).toBeNull();
    expect(new GardenGround(FOREST, null, ground).areas).toBe(areas);
  });

  it('makes a way as much longer as the areas on it slow the ants', () => {
    expect(areas.slowness(0, 0, 150, 0)).toBe(1);
    const { pace } = FOREST.areas;
    const slow = areas.slowness(-900, 700, 900, 700);
    expect(slow).toBeGreaterThan(1);
    expect(slow).toBeLessThanOrEqual(1 / pace.ferny);
  });

  it('grows more of each area’s plants there, and moves nothing the ants walk round', () => {
    const { areas: _none, ...plainForest } = FOREST;
    const plain = new GardenGround(plainForest);
    expect(ground.obstacles).toEqual(plain.obstacles);
    const forest = ground.forest;
    if (!forest) throw new Error('no forest');
    expect(forest.flowerClumps.slice(0, plain.forest?.flowerClumps.length)).toEqual(
      plain.forest?.flowerClumps,
    );
    const share = shares(1_000);
    const density = (spots: readonly { x: number; z: number }[], area: ForestArea) =>
      spots.filter(({ x, z }) => areas.at(x, z) === area).length / share[area];
    expect(density(forest.ferns, 'ferny')).toBeGreaterThan(4 * density(forest.ferns, 'plain'));
    expect(density(forest.moss, 'mossy')).toBeGreaterThan(3 * density(forest.moss, 'plain'));
    expect(density(forest.flowerClumps, 'flowery')).toBeGreaterThan(
      2 * density(forest.flowerClumps, 'plain'),
    );
  });
});

describe('the food of the forest’s areas (M7-04)', () => {
  const { areas: _shares, ...plainFood } = FOOD_BALANCE;
  const spawner = new FoodSpawner(42, ground, FOOD_BALANCE);
  const plain = new FoodSpawner(42, ground, plainFood);

  it('changes only what falls on an area, neither when nor where', () => {
    const count: Record<ForestArea, Partial<Record<string, number>>> = {
      plain: {},
      ferny: {},
      mossy: {},
      flowery: {},
    };
    let proteinNow = 0;
    let proteinWas = 0;
    for (let slot = 0; slot < 30_000; slot++) {
      const item = spawner.drawForest(slot)?.data();
      const was = plain.drawForest(slot)?.data();
      expect(item && [item.id, item.x, item.z]).toEqual(was && [was.id, was.x, was.z]);
      if (!item || !was) continue;
      const area = areas.at(item.x, item.z);
      if (area === 'plain') expect(item).toEqual(was);
      count[area][item.kind] = (count[area][item.kind] ?? 0) + 1;
      proteinNow += item.proteinMg;
      proteinWas += was.proteinMg;
    }
    const seedsPerInsect = (area: ForestArea) =>
      (count[area].seeds ?? 0) / (count[area].insect ?? 1);
    expect(seedsPerInsect('flowery')).toBeGreaterThan(1.8 * seedsPerInsect('plain'));
    expect(seedsPerInsect('ferny')).toBeLessThan(0.75 * seedsPerInsect('plain'));
    // The forest feeds a colony as it did.
    expect(proteinNow / proteinWas).toBeGreaterThan(0.93);
    expect(proteinNow / proteinWas).toBeLessThan(1.07);
  });
});
