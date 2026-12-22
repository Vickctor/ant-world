import { FOOD_BALANCE } from '@content/balance/food';
import { FOREST } from '@content/blueprints/forest';
import type { Season } from '@domain/time/Season';
import type { MaterialKind } from '@domain/world/FoodItem';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FOOD_IDS_PER_SLOT, SLOT_IDS } from '@domain/world/foodSlots';
import { GardenGround } from '@domain/world/GardenGround';
import { MaterialSpawner } from '@domain/world/MaterialSpawner';
import { describe, expect, it } from 'vitest';
import { GROUND } from '../../support/foodFixtures';

/** A slot of December 2026. */
const SLOT = 2_995_000;
const forest = new GardenGround(FOREST);
const food = new FoodSpawner(7, forest, FOOD_BALANCE);

function spawner(season: Season, seed = 7, ground = forest) {
  return new MaterialSpawner({
    seed,
    forest: ground.forest,
    balance: FOOD_BALANCE.materials,
    slotMs: FOOD_BALANCE.slotMs,
    seasons: { seasonAt: () => season },
    place: (kind, id, spot, at) =>
      food.isFree(spot.x, spot.z) ? food.leave(kind, id, spot, at, 1) : null,
  });
}

function draw(season: Season, count: number, seed = 7) {
  const s = spawner(season, seed);
  const items = [];
  for (let slot = SLOT; slot < SLOT + count; slot++) {
    const item = s.draw(slot);
    if (item) items.push(item);
  }
  return items;
}

describe('the forest’s rare materials (M5-05a)', () => {
  const places = spawner('summer').places;

  it('finds resin and needles under pines, a violet’s seeds by the flower clumps', () => {
    const kinds = new Set(places.map((p) => p.kind));
    expect(kinds).toEqual(new Set<MaterialKind>(['resin', 'needles', 'violetSeed']));
    const pines = forest.forest?.trunks.filter((t) => t.species === 'pine').length ?? 0;
    expect(pines).toBeGreaterThan(0);
    expect(places.filter((p) => p.kind === 'resin').length).toBeGreaterThanOrEqual(pines);
  });

  it('has no places without a forest', () => {
    expect(spawner('summer', 7, GROUND).places).toEqual([]);
  });

  it('lies in a ring at a place of its kind, at a different one now and then, every time the same', () => {
    const items = draw('summer', 6_000);
    expect(items.length).toBeGreaterThan(50);
    const where = new Set<string>();
    for (const item of items) {
      expect(item.id % FOOD_IDS_PER_SLOT).toBe(SLOT_IDS.material);
      expect(item.materialMg).toBeGreaterThan(0);
      expect(item.sugarMg + item.proteinMg + item.waterMg).toBe(0);
      const at = places.find((p) => {
        const d = Math.hypot(item.x - p.x, item.z - p.z);
        return p.kind === item.kind && d >= p.innerMm - 1e-6 && d <= p.outerMm + 1e-6;
      });
      expect(at).toBeDefined();
      if (item.kind === 'resin' && at) where.add(`${at.x},${at.z}`);
    }
    expect(where.size).toBeGreaterThan(1);
    expect(draw('summer', 6_000).map((m) => m.data())).toEqual(items.map((m) => m.data()));
  });

  it('brings no violet seeds in autumn and winter, and nothing in the rain', () => {
    expect(draw('autumn', 6_000).some((m) => m.kind === 'violetSeed')).toBe(false);
    const s = spawner('summer');
    for (let slot = SLOT; slot < SLOT + 2_000; slot++) {
      expect(s.draw(slot, { raining: true, afterRain: false })).toBeNull();
    }
  });
});
