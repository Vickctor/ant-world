import { FOOD_BALANCE } from '@content/balance/food';
import { FOOD_MODELS } from '@content/foodModels';
import { FOOD_OUTLINES, OUTLINE_SIZES } from '@content/foodOutlines.gen';
import { FoodItem, type FoodKind } from '@domain/world/FoodItem';
import { drawnSize, rimAt, widestRim } from '@domain/world/foodRim';
import { describe, expect, it } from 'vitest';

function food(kind: FoodKind, changes: { yaw?: number; left?: number; scale?: number } = {}) {
  const { yaw = 0, left = 1, scale = 1 } = changes;
  return new FoodItem({
    ...{ id: 1, kind, scale, x: 0, z: 0, yaw, appearedAt: 0, freshUntil: 1, goneAt: 2 },
    ...{ spoiled: false, sugarMg: 0, proteinMg: 0, waterMg: 10 * left, takenMg: 10 * (1 - left) },
  });
}

describe('foodRim', () => {
  it('knows the drawn outline of every kind of food, at every size', () => {
    for (const kind of Object.keys(FOOD_MODELS) as FoodKind[]) {
      const rows = FOOD_OUTLINES[FOOD_MODELS[kind]];
      expect(rows, kind).toHaveLength(OUTLINE_SIZES.length);
      expect(widestRim(food(kind)), kind).toBeGreaterThan(0.5);
    }
  });

  it('draws a piece smaller with what is taken, down to a crumb', () => {
    expect(drawnSize(food('puddle'))).toBe(1);
    expect(drawnSize(food('puddle', { left: 0.125 }))).toBeCloseTo(0.5, 6);
    expect(drawnSize(food('puddle', { left: 0.001, scale: 2 }))).toBeCloseTo(
      2 * FOOD_BALANCE.leastDrawn,
      6,
    );
  });

  it('is not a circle: a puddle reaches farther one way than the other', () => {
    const puddle = food('puddle');
    const sides = Array.from({ length: 24 }, (_, k) => rimAt(puddle, (k / 24) * 2 * Math.PI));
    expect(Math.max(...sides) - Math.min(...sides)).toBeGreaterThan(3);
    expect(widestRim(puddle)).toBeCloseTo(Math.max(...sides), 1);
  });

  it('turns with the piece as three.js turns its model, and shrinks with it', () => {
    const yaw = 0.7;
    const turned = food('puddle', { yaw });
    for (const angle of [0, 1.1, 2.9, 5]) {
      // A point (cos a, sin a) of the model comes to the angle a − yaw in (x, z).
      expect(rimAt(turned, angle - yaw)).toBeCloseTo(rimAt(food('puddle'), angle), 6);
    }
    const half = food('puddle', { left: 0.125 });
    expect(rimAt(half, 1) / rimAt(food('puddle'), 1)).toBeCloseTo(0.5, 1);
  });
});
