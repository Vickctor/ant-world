import { FOOD_BALANCE } from '@content/balance/food';
import { FOREST } from '@content/blueprints/forest';
import type { Season } from '@domain/time/Season';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FruitBearers } from '@domain/world/FruitBearers';
import { FOOD_IDS_PER_SLOT } from '@domain/world/foodSlots';
import { FRUIT_KINDS, type FruitKind } from '@domain/world/forestSpecies';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';
import { GROUND } from '../../support/foodFixtures';

/** A slot of December 2026. */
const SLOT = 2_995_000;
const FRUIT = FOOD_BALANCE.fruit;
const forest = new GardenGround(FOREST);

function fall(season: Season, count: number, seed = 7) {
  const spawner = new FoodSpawner(seed, forest, FOOD_BALANCE, null, { seasonAt: () => season });
  const items = [];
  for (let slot = SLOT; slot < SLOT + count; slot++) {
    const item = spawner.drawFruit(slot);
    if (item) items.push(item);
  }
  return items;
}

describe('the forest’s bearing plants (M5-02f, ADR-0093)', () => {
  const bearers = new FruitBearers(forest.forest, FRUIT).bearers;

  it('finds every fruit’s plant in the forest: an old oak, fruit trees, bushes, strawberries', () => {
    const kinds = new Set(bearers.map((b) => b.kind));
    expect(kinds).toEqual(new Set(FRUIT_KINDS));
    const oak = bearers.find((b) => b.kind === 'acorn' && b.weight === FRUIT.bearerWeight.trunk);
    expect(oak).toBeDefined();
    for (const b of bearers) expect(b.outerMm).toBeGreaterThan(b.innerMm);
  });

  it('has none without a forest', () => {
    expect(new FruitBearers(GROUND.forest, FRUIT).bearers).toEqual([]);
  });
});

describe('fruit falling under its plant (M5-02f, ADR-0093)', () => {
  const bearers = new FruitBearers(forest.forest, FRUIT).bearers;

  it('lies in the ring under a plant of its kind, under ids of its own, every time the same', () => {
    const items = fall('autumn', 3_000);
    expect(items.length).toBeGreaterThan(100);
    for (const item of items) {
      expect(item.id % FOOD_IDS_PER_SLOT).toBe(2);
      const under = bearers.some((b) => {
        const d = Math.hypot(item.x - b.x, item.z - b.z);
        return b.kind === item.kind && d >= b.innerMm - 1e-6 && d <= b.outerMm + 1e-6;
      });
      expect(under).toBe(true);
      for (const o of forest.obstacles) {
        expect(Math.hypot(item.x - o.x, item.z - o.z)).toBeGreaterThanOrEqual(o.radius);
      }
    }
    expect(fall('autumn', 3_000).map((f) => f.data())).toEqual(items.map((f) => f.data()));
  });

  it('follows each fruit’s season: berries in summer, fruit and nuts in autumn, few in winter', () => {
    const slots = 6_000;
    const by = (season: Season) => {
      const items = fall(season, slots);
      const kinds = new Map<FruitKind, number>();
      for (const item of items) {
        const kind = item.kind as FruitKind;
        kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      }
      return { count: items.length, kinds };
    };
    const summer = by('summer');
    const autumn = by('autumn');
    const winter = by('winter');
    expect(autumn.count).toBeGreaterThan(summer.count);
    expect(winter.count).toBeLessThan(summer.count);
    expect(winter.count).toBeGreaterThan(0);
    for (const kind of FRUIT_KINDS) {
      for (const [season, seen] of [
        ['summer', summer],
        ['autumn', autumn],
        ['winter', winter],
      ] as const) {
        if (FRUIT.seasons[kind][season] === 0) expect(seen.kinds.get(kind) ?? 0).toBe(0);
      }
    }
    expect(summer.kinds.get('strawberry') ?? 0).toBeGreaterThan(0);
    expect(autumn.kinds.get('acorn') ?? 0).toBeGreaterThan(autumn.kinds.get('wildPear') ?? 0);
  });

  it('drops a dozen or so a day in autumn, fewer in summer', () => {
    const perDay = (season: Season) => (fall(season, 6_000).length / 6_000) * 144;
    expect(perDay('autumn')).toBeGreaterThan(8);
    expect(perDay('autumn')).toBeLessThan(14.4);
    expect(perDay('summer')).toBeGreaterThan(3);
    expect(perDay('summer')).toBeLessThan(perDay('autumn'));
  });

  it('brings none where there is no forest', () => {
    const spawner = new FoodSpawner(7, GROUND, FOOD_BALANCE);
    for (let slot = SLOT; slot < SLOT + 200; slot++) expect(spawner.drawFruit(slot)).toBeNull();
  });
});

describe('the clearing’s fruiting plants (M5-02f, ADR-0093)', () => {
  const layout = forest.forest;
  const sunny = [
    ...(layout?.bushes ?? []),
    ...(layout?.saplings ?? []),
    ...(layout?.flowerClumps ?? []),
  ].filter((thing) => thing.sunny);

  it('stand in the clearing near the nest, clear of the patch’s own things', () => {
    expect(sunny).toHaveLength(5);
    const { entrance, midden, stones, plants } = FOREST;
    for (const thing of sunny) {
      expect(Math.max(Math.abs(thing.x), Math.abs(thing.z))).toBeLessThan(
        FOREST.forest.patchMm / 2,
      );
      expect(Math.hypot(thing.x - entrance.x, thing.z - entrance.z)).toBeGreaterThan(50);
      expect(Math.hypot(thing.x - midden.x, thing.z - midden.z)).toBeGreaterThan(30);
      for (const s of [...stones, ...plants]) {
        expect(Math.hypot(thing.x - s.x, thing.z - s.z)).toBeGreaterThan(s.radiusMm + 20);
      }
    }
  });

  it('bear more than the shaded ones, so a summer day brings the clearing a few berries', () => {
    const bearers = new FruitBearers(layout, FRUIT).bearers;
    const clump = (b: (typeof bearers)[number]) => b.kind === 'strawberry';
    const weights = new Set(bearers.filter(clump).map((b) => b.weight));
    expect(weights).toEqual(
      new Set([FRUIT.bearerWeight.clump, FRUIT.bearerWeight.clump * FRUIT.bearerWeight.sunny]),
    );
    const summer = fall('summer', 6_000);
    const inClearing = summer.filter((f) => Math.max(Math.abs(f.x), Math.abs(f.z)) < 250);
    const perDay = (inClearing.length / 6_000) * 144;
    expect(perDay).toBeGreaterThan(2);
    expect(perDay).toBeLessThan(6);
  });
});
