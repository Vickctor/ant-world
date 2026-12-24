import { DIFFICULTIES } from '@content/balance/difficulty';
import { FOOD_BALANCE } from '@content/balance/food';
import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { FOREST } from '@content/blueprints/forest';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import type { FoodItem } from '@domain/world/FoodItem';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { ForageGrounds } from '@domain/world/ForageGrounds';
import { GardenGround } from '@domain/world/GardenGround';
import { GroundFood } from '@domain/world/GroundFood';
import { describe, expect, it } from 'vitest';

const SEED = 42;
const SLOT = 2_995_000;
const SLOTS = 2_000;
const ground = new GardenGround(FOREST);
const spawner = new FoodSpawner(SEED, ground, FOOD_BALANCE);
const forest = new BigForest(BIG_FOREST);
const far = { cells: new CoarseForestNav(forest, 1.5), innerHalfMm: forest.innerHalfMm };
const food = new GroundFood({
  ...{ seed: SEED, spawner, balance: FOOD_BALANCE, seasons: ALWAYS_SUMMER, far },
  areas: ground.areas,
  insectsAfterRain: 2,
});
const DRY = { raining: false, afterRain: false };

function grounds(): ForageGrounds {
  return new ForageGrounds(GROUNDS_BALANCE, DIFFICULTIES.normal.foraging, SEED);
}

function drawn(g: ForageGrounds): FoodItem[] {
  const out: FoodItem[] = [];
  for (let k = 0; k < SLOTS; k++) {
    const item = food.draw(SLOT + k, g, DRY);
    if (item) out.push(item);
  }
  return out;
}

describe('GroundFood', () => {
  it('brings the chosen area food of its own, inside it, by how rich it is', () => {
    const g = grounds();
    expect(drawn(g)).toEqual([]);
    // Two metres to the east: in the 20 m forest.
    const area = g.home + 2;
    g.choose(area);
    const fresh = drawn(g);
    const expected =
      SLOTS * FOOD_BALANCE.chancePerSlot * GROUNDS_BALANCE.chosenChance * g.richness(area);
    expect(fresh.length).toBeGreaterThan(expected * 0.8);
    expect(fresh.length).toBeLessThan(expected * 1.1);
    for (const { x, z } of fresh) expect(g.areaAt(x, z)).toBe(area);
    g.harvest(2_000, 0, 0, GROUNDS_BALANCE.capacityMg.protein * 2);
    expect(drawn(g)).toEqual([]);
  });

  it('brings nothing in a slot of rain, and the same in every game of the seed', () => {
    const g = grounds();
    g.choose(g.home + 1);
    expect(food.draw(SLOT, g, { raining: true, afterRain: false })).toBeNull();
    expect(drawn(g).map((item) => item.data())).toEqual(drawn(g).map((item) => item.data()));
  });

  it('brings a big colony fruit on its chosen area too, and a smaller one none (M8-05)', () => {
    const g = grounds();
    const area = g.home + 2;
    g.choose(area);
    const fruit = () =>
      Array.from({ length: SLOTS }, (_, k) => food.drawFruit(SLOT + k, g, DRY)).filter(
        (item) => item !== null,
      );
    expect(fruit()).toEqual([]);
    const { aboveLevel, fruitChance } = GROUNDS_BALANCE.bigColony;
    g.grow(aboveLevel + 4);
    const come = fruit();
    const expected = SLOTS * fruitChance * 4 * g.richness(area);
    expect(come.length).toBeGreaterThan(expected * 0.7);
    expect(come.length).toBeLessThan(expected * 1.3);
    const kinds = Object.keys(FOOD_BALANCE.fruit?.seasons ?? {});
    for (const { x, z, kind } of come) {
      expect(g.areaAt(x, z)).toBe(area);
      expect(kinds).toContain(kind);
    }
  });

  it('keeps none of it away where nothing wears the grounds, whatever their luck', () => {
    const g = new ForageGrounds(GROUNDS_BALANCE, DIFFICULTIES.kid.foraging, SEED);
    const poor = Array.from({ length: g.count }, (_, area) => area).find(
      (area) => g.fertility(area) < 0.7,
    );
    const [x, z] = [g.middleX(poor ?? 0), g.middleZ(poor ?? 0)];
    const come = (id: number) => food.comes({ id, x, z } as FoodItem, g, 1);
    expect(Array.from({ length: 200 }, (_, id) => come(id))).not.toContain(false);
  });

  it('keeps scattered food away from an exhausted area, the more the poorer it is', () => {
    const g = grounds();
    const items: FoodItem[] = [];
    for (let k = 0; k < 4 * SLOTS; k++) {
      const item = spawner.draw(SLOT + k, DRY);
      if (item) items.push(item);
    }
    const coming = () => items.filter((item) => food.comes(item, g, 1)).length / items.length;
    expect(coming()).toBe(1);
    g.harvest(0, 0, 0, GROUNDS_BALANCE.capacityMg.protein * 0.6);
    expect(coming()).toBeCloseTo(0.4, 1);
  });
});
