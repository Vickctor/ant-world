import { Waste } from '@domain/colony/Waste';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

describe('Waste', () => {
  it('gathers in the nest, is picked up and lands on the midden', () => {
    const waste = new Waste();
    waste.add(1.5);
    expect(waste.data()).toEqual({ nestMg: 1.5, middenMg: 0, mouldMg: 0 });
    expect(waste.take(1)).toBe(1);
    // There is only half a mg left to pick up.
    expect(waste.take(1)).toBe(0.5);
    expect(waste.nestMg).toBe(0);
    expect(waste.version).toBe(0);
    waste.dump(1.5);
    expect(waste.data()).toEqual({ nestMg: 0, middenMg: 1.5, mouldMg: 0 });
    // The midden's view rebuilds when it grows, not for nothing.
    expect(waste.version).toBe(1);
    waste.dump(0);
    expect(waste.version).toBe(1);
  });

  it('loads what it saved, and hashes both amounts', () => {
    const waste = new Waste({ nestMg: 0.25, middenMg: 3, mouldMg: 0 });
    expect(new Waste(waste.data()).data()).toEqual({ nestMg: 0.25, middenMg: 3, mouldMg: 0 });
    const before = new StateHasher().add(waste).digest();
    waste.dump(0.5);
    expect(new StateHasher().add(waste).digest()).not.toBe(before);
  });

  it('refuses negative or broken amounts', () => {
    expect(() => new Waste({ nestMg: -1, middenMg: 0, mouldMg: 0 })).toThrow(RangeError);
    expect(() => new Waste({ nestMg: 0, middenMg: Number.NaN })).toThrow(RangeError);
    const waste = new Waste();
    expect(() => waste.add(-0.1)).toThrow(RangeError);
    expect(() => waste.take(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => waste.dump(-2)).toThrow(RangeError);
  });
});
