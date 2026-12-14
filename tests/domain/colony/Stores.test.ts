import { Stores } from '@domain/colony/Stores';
import { StateHasher } from '@domain/core/StateHasher';
import { mg } from '@domain/core/units';
import { describe, expect, it } from 'vitest';

describe('Stores', () => {
  it('holds what goes in and gives out what there is', () => {
    const stores = new Stores({ sugar: 5, protein: 1, water: 0 });
    stores.deposit('sugar', mg(2.5));
    expect(stores.amount('sugar')).toBe(7.5);
    expect(stores.withdraw('protein', mg(0.4))).toBeCloseTo(0.4);
    expect(stores.withdraw('protein', mg(3))).toBeCloseTo(0.6);
    expect(stores.amount('protein')).toBe(0);
  });

  it('refuses negative and endless amounts', () => {
    expect(() => new Stores({ sugar: -1, protein: 0, water: 0 })).toThrow(RangeError);
    expect(() => new Stores({ sugar: 0, protein: Number.NaN, water: 0 })).toThrow(RangeError);
    const stores = new Stores({ sugar: 1, protein: 1, water: 0 });
    expect(() => stores.deposit('sugar', mg(-1))).toThrow(RangeError);
    expect(() => stores.withdraw('sugar', mg(Number.POSITIVE_INFINITY))).toThrow(RangeError);
  });

  it('is part of the state hash', () => {
    const hash = (stores: Stores) => new StateHasher().add(stores).digest();
    const a = new Stores({ sugar: 1, protein: 2, water: 0 });
    const b = new Stores({ sugar: 1, protein: 2, water: 0 });
    expect(hash(a)).toBe(hash(b));
    b.withdraw('sugar', mg(0.001));
    expect(hash(a)).not.toBe(hash(b));
  });
});
