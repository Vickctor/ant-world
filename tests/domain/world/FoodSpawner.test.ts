import { FOOD_BALANCE } from '@content/balance/food';
import { FOREST } from '@content/blueprints/forest';
import { SeededRng } from '@domain/core/SeededRng';
import { MS_PER_HOUR } from '@domain/core/units';
import { FOOD_KINDS, type FoodItem, type FoodKind } from '@domain/world/FoodItem';
import { FOOD_IDS_PER_SLOT, FoodSpawner } from '@domain/world/FoodSpawner';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';
import { GROUND } from '../../support/foodFixtures';

/** A slot of December 2026. */
const SLOT = 2_995_000;

function drawMany(seed: number, count: number): FoodItem[] {
  const spawner = new FoodSpawner(seed, GROUND, FOOD_BALANCE);
  const items: FoodItem[] = [];
  for (let slot = SLOT; slot < SLOT + count; slot++) {
    const item = spawner.draw(slot);
    if (item) items.push(item);
  }
  return items;
}

describe('FoodSpawner', () => {
  it('draws the same food for the same seed and slot, whenever it is asked', () => {
    const spawner = new FoodSpawner(42, GROUND, FOOD_BALANCE);
    const first = drawMany(42, 40).map((item) => item.data());
    expect(first.length).toBeGreaterThan(5);
    expect(drawMany(42, 40).map((item) => item.data())).toEqual(first);
    // Order does not matter: a slot drawn alone gives the same piece.
    const last = first.at(-1);
    const slot = (last?.id ?? 0) / FOOD_IDS_PER_SLOT;
    expect(spawner.draw(slot)?.data()).toEqual(last);
    // Another seed is another garden.
    expect(drawMany(43, 40).map((item) => item.data())).not.toEqual(first);
  });

  it('brings food in about two slots of seven, small things mostly, an apple rarely', () => {
    const slots = 6_000;
    const items = drawMany(7, slots);
    expect(items.length / slots).toBeGreaterThan(0.26);
    expect(items.length / slots).toBeLessThan(0.32);
    const share = (kind: FoodKind) =>
      items.filter((item) => item.kind === kind).length / items.length;
    // Dead insects bring most of the protein (M2-09: the garden's protein sets the colony's
    // pace); since M5-02e (ADR-0091) fewer of them, each ten pieces' worth.
    const protein = (kind?: FoodKind) =>
      items.filter((item) => !kind || item.kind === kind).reduce((mg, f) => mg + f.proteinMg, 0);
    expect(protein('insect')).toBeGreaterThan(protein() / 2);
    expect(share('insect')).toBeLessThan(share('honeydew'));
    expect(share('apple')).toBeGreaterThan(0.01);
    expect(share('apple')).toBeLessThan(0.045);
    // Every kind the garden brings by itself (rain drops come only with rain, M1-09).
    for (const kind of FOOD_KINDS) {
      if (FOOD_BALANCE.kinds[kind].weight > 0) {
        expect(share(kind)).toBeGreaterThanOrEqual(share('apple'));
      } else {
        expect(share(kind)).toBe(0);
      }
    }
    const big = items.filter((item) => item.scale === 1.3).length / items.length;
    expect(big).toBeGreaterThan(0.16);
    expect(big).toBeLessThan(0.24);
  });

  it('puts food on bare soil, clear of stones, plants, leaves and the nest', () => {
    const { placement } = FOOD_BALANCE;
    const b = GROUND.blueprint;
    const half = GROUND.halfMm - placement.edgeMarginMm;
    for (const item of drawMany(11, 3_000)) {
      expect(Math.abs(item.x)).toBeLessThanOrEqual(half);
      expect(Math.abs(item.z)).toBeLessThanOrEqual(half);
      expect(GROUND.lawn(item.x, item.z)).toBeLessThanOrEqual(placement.maxLawn);
      expect(Math.hypot(item.x - b.entrance.x, item.z - b.entrance.z)).toBeGreaterThanOrEqual(
        placement.entranceClearMm,
      );
      expect(Math.hypot(item.x - b.midden.x, item.z - b.midden.z)).toBeGreaterThanOrEqual(
        b.midden.radiusMm,
      );
      for (const o of GROUND.obstacles) {
        expect(Math.hypot(item.x - o.x, item.z - o.z)).toBeGreaterThanOrEqual(o.radius);
      }
      for (const leaf of b.leaves) {
        expect(Math.hypot(item.x - leaf.x, item.z - leaf.z)).toBeGreaterThanOrEqual(
          placement.leafRadiusMm * leaf.scale,
        );
      }
    }
  });

  it('turns food up when its slot ends, with food and times by its kind and size', () => {
    for (const item of drawMany(5, 200)) {
      const kind = FOOD_BALANCE.kinds[item.kind];
      const slot = item.id / FOOD_IDS_PER_SLOT;
      expect(Number.isInteger(slot)).toBe(true);
      expect(item.appearedAt).toBe((slot + 1) * FOOD_BALANCE.slotMs);
      expect(item.freshUntil).toBe(item.appearedAt + kind.freshHours * MS_PER_HOUR);
      expect(item.goneAt).toBe(item.appearedAt + kind.lastsHours * MS_PER_HOUR);
      expect(item.spoiled).toBe(false);
      // The food goes with the volume.
      expect(item.sugarMg).toBeCloseTo(kind.sugarMg * item.scale ** 3, 12);
      expect(item.proteinMg).toBeCloseTo(kind.proteinMg * item.scale ** 3, 12);
    }
  });

  it('drops a middle-sized piece on free ground near the entrance for the debug panel', () => {
    const spawner = new FoodSpawner(1, GROUND, FOOD_BALANCE);
    const rng = new SeededRng(3);
    const [inner, outer] = FOOD_BALANCE.debugDropRingMm;
    const e = GROUND.blueprint.entrance;
    for (const kind of FOOD_KINDS) {
      const item = spawner.drop(kind, 17, 5_000, rng);
      if (!item) throw new Error('a free spot expected');
      const k = FOOD_BALANCE.kinds[kind];
      expect(item.data()).toMatchObject({ id: 17, kind, scale: 1, appearedAt: 5_000, takenMg: 0 });
      expect(item.freshUntil).toBe(5_000 + k.freshHours * MS_PER_HOUR);
      expect(item.sugarMg).toBe(k.sugarMg);
      const r = Math.hypot(item.x - e.x, item.z - e.z);
      expect(r).toBeGreaterThanOrEqual(inner - 1e-9);
      expect(r).toBeLessThanOrEqual(outer + 1e-9);
      expect(GROUND.lawn(item.x, item.z)).toBeLessThanOrEqual(FOOD_BALANCE.placement.maxLawn);
    }
  });

  it('brings nothing when it finds no free spot', () => {
    const nowhere = {
      ...FOOD_BALANCE,
      chancePerSlot: 1,
      placement: { ...FOOD_BALANCE.placement, maxLawn: -1 },
    };
    const spawner = new FoodSpawner(1, GROUND, nowhere);
    for (let slot = SLOT; slot < SLOT + 20; slot++) expect(spawner.draw(slot)).toBeNull();
  });
});

describe('the garden’s food by season (M4-01)', () => {
  const draw = (season: 'spring' | 'summer' | 'autumn' | 'winter', count: number) => {
    const spawner = new FoodSpawner(7, GROUND, FOOD_BALANCE, null, { seasonAt: () => season });
    const items: FoodItem[] = [];
    for (let slot = SLOT; slot < SLOT + count; slot++) {
      const item = spawner.draw(slot);
      if (item) items.push(item);
    }
    return items;
  };

  it('keeps summer as the garden before the seasons', () => {
    const plain = drawMany(7, 300).map((item) => item.data());
    expect(draw('summer', 300).map((item) => item.data())).toEqual(plain);
  });

  it('brings less in spring and autumn, and in winter a little but never nothing', () => {
    const slots = 3_000;
    const summer = draw('summer', slots).length;
    expect(draw('spring', slots).length / summer).toBeCloseTo(0.65, 1);
    expect(draw('autumn', slots).length / summer).toBeCloseTo(0.6, 1);
    const winter = draw('winter', slots);
    expect(winter.length / summer).toBeCloseTo(0.25, 1);
    // A winter's day (144 slots) still has something to fetch.
    expect(winter.length / (slots / 144)).toBeGreaterThan(5);
  });

  it('brings no honeydew in winter, more seeds in spring and more fruit in autumn', () => {
    const share = (items: readonly FoodItem[], kind: FoodKind) =>
      items.filter((item) => item.kind === kind).length / items.length;
    const summer = draw('summer', 3_000);
    expect(share(draw('winter', 6_000), 'honeydew')).toBe(0);
    expect(share(draw('spring', 3_000), 'seeds')).toBeGreaterThan(share(summer, 'seeds'));
    expect(share(draw('autumn', 6_000), 'apple')).toBeGreaterThan(share(summer, 'apple'));
  });
});

describe('FoodSpawner in the forest (M7-02)', () => {
  const forest = new GardenGround(FOREST);
  const spawner = new FoodSpawner(42, forest, FOOD_BALANCE);
  const slots = Array.from({ length: 3_000 }, (_, k) => SLOT + k);

  it('keeps the clearing’s food what it was, inside the old patch', () => {
    const half = FOREST.forest.patchMm / 2;
    const items = slots.map((slot) => spawner.draw(slot)).filter((f) => f !== null);
    expect(items.length).toBeGreaterThan(slots.length * 0.22);
    for (const { x, z } of items) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(half);
  });

  it('brings about as much again anywhere in the forest, under ids of its own', () => {
    const items = slots.map((slot) => spawner.drawForest(slot)).filter((f) => f !== null);
    expect(items.length).toBeGreaterThan(slots.length * 0.22);
    const quarters = new Set(items.map(({ x, z }) => `${Math.sign(x)}${Math.sign(z)}`));
    expect(quarters.size).toBe(4);
    for (const item of items) {
      expect(forest.inForest(item.x, item.z)).toBe(true);
      expect(item.id % FOOD_IDS_PER_SLOT).toBe(1);
    }
    expect(items.some(({ x }) => Math.abs(x) > 700)).toBe(true);
  });

  it('brings none where there is no forest', () => {
    expect(slots.slice(0, 200).map((slot) => drawn().drawForest(slot))).toEqual(
      new Array(200).fill(null),
    );
  });
});

const drawn = () => new FoodSpawner(42, GROUND, FOOD_BALANCE);

describe('a dead insect’s plenty (M5-02e, ADR-0091)', () => {
  it('holds ten small flies’ worth at the same drawn size, so it takes ten times the trips', () => {
    const fly = FOOD_BALANCE.kinds.insect;
    expect(fly.radiusMm).toBe(2.5);
    expect(fly.proteinMg / fly.freshMg).toBeCloseTo(0.2);
    // A worker takes a bite of 1 mg: a middle-sized fly is twenty of them.
    expect(fly.freshMg).toBe(20);
    expect(FOOD_BALANCE.kinds.preySpider.freshMg).toBe(180);
  });

  it('brings the garden about half as much protein again as before', () => {
    const { kinds, chancePerSlot } = FOOD_BALANCE;
    const total = FOOD_KINDS.reduce((sum, kind) => sum + kinds[kind].weight, 0);
    const proteinPerSlot = (insectProtein: number, insectWeight: number, chance: number) =>
      (chance / (total - kinds.insect.weight + insectWeight)) *
      FOOD_KINDS.reduce((mg, kind) => {
        if (kind === 'insect') return mg + insectWeight * insectProtein;
        return mg + kinds[kind].weight * kinds[kind].proteinMg;
      }, 0);
    const before = proteinPerSlot(0.4, 34, 0.4);
    const now = proteinPerSlot(kinds.insect.proteinMg, kinds.insect.weight, chancePerSlot);
    expect(now / before).toBeGreaterThan(1.4);
    expect(now / before).toBeLessThan(1.6);
  });
});
