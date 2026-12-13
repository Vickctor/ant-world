import { StateHasher } from '@domain/core/StateHasher';
import { FoodItem, type FoodItemData, isFoodKind } from '@domain/world/FoodItem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';

function piece(id: number, changes: Partial<FoodItemData> = {}): FoodItem {
  return new FoodItem({
    id,
    kind: 'biscuit',
    scale: 1,
    x: 10,
    z: -20,
    yaw: 0.5,
    appearedAt: 1_000,
    freshUntil: 2_000,
    goneAt: 3_000,
    spoiled: false,
    sugarMg: 2,
    proteinMg: 0.2,
    ...changes,
  });
}

const hashOf = (value: SurfaceFood | FoodItem) => new StateHasher().add(value).digest();

describe('FoodItem', () => {
  it('gives its data back and spoils once', () => {
    const item = piece(8);
    expect(new FoodItem(item.data()).data()).toEqual(item.data());
    const fresh = hashOf(item);
    item.spoil();
    expect(item.spoiled).toBe(true);
    expect(item.data().spoiled).toBe(true);
    expect(hashOf(item)).not.toBe(fresh);
  });

  it('refuses times out of order', () => {
    expect(() => piece(1, { freshUntil: 500 })).toThrow(RangeError);
    expect(() => piece(1, { goneAt: 1_500 })).toThrow(RangeError);
  });

  it('knows the food kinds', () => {
    expect(isFoodKind('apple')).toBe(true);
    expect(isFoodKind('cake')).toBe(false);
    expect(isFoodKind(3)).toBe(false);
  });
});

describe('SurfaceFood', () => {
  it('keeps its food oldest first, and counts every change the view shows', () => {
    const food = new SurfaceFood();
    expect(food.lastSlot).toBeNull();
    food.add(piece(8));
    food.add(piece(16));
    expect(() => food.add(piece(16))).toThrow(RangeError);
    expect(food.version).toBe(2);
    food.touch();
    food.removeAt(0);
    expect(food.version).toBe(4);
    expect(food.items.map((item) => item.id)).toEqual([16]);
  });

  it('draws slots in order', () => {
    const food = new SurfaceFood([], 10);
    food.drawnUpTo(10);
    food.drawnUpTo(12);
    expect(() => food.drawnUpTo(11)).toThrow(RangeError);
    expect(food.lastSlot).toBe(12);
  });

  it('hashes its slot and its food, not its version', () => {
    const a = new SurfaceFood([piece(8)], 5);
    const b = new SurfaceFood([piece(8)], 5);
    b.touch();
    expect(hashOf(b)).toBe(hashOf(a));
    expect(hashOf(new SurfaceFood([piece(8)], 6))).not.toBe(hashOf(a));
    expect(hashOf(new SurfaceFood([piece(8)], null))).not.toBe(hashOf(a));
    expect(hashOf(new SurfaceFood([piece(8, { x: 11 })], 5))).not.toBe(hashOf(a));
  });
});
