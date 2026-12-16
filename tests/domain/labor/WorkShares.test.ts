import { StateHasher } from '@domain/core/StateHasher';
import { apportion } from '@domain/labor/apportion';
import { SHARE_KINDS } from '@domain/labor/WorkKind';
import { isShareTable, type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import { describe, expect, it } from 'vitest';

const DEFAULT: ShareTable = {
  forage: 15,
  tend: 10,
  clean: 5,
  dig: 0,
  scout: 5,
  nurse: 35,
  reserve: 30,
};

const quotas = (shares: WorkShares, cap: number) => {
  const out = new Int32Array(SHARE_KINDS.length);
  shares.quotas(cap, out);
  return [...out];
};

/** `apportion` over a few weights, as a plain array. */
const split = (total: number, weights: number[]) => {
  const out = new Int32Array(weights.length);
  apportion(total, weights, weights.length, out, new Int32Array(weights.length));
  return [...out];
};

describe('apportion', () => {
  it('splits by the largest remainders, nothing to a weight of 0', () => {
    expect(split(6, [50, 50, 0])).toEqual([3, 3, 0]);
    // 3 × 0.5 = 1.5 each: the tie goes to the earlier kind.
    expect(split(3, [50, 50, 0])).toEqual([2, 1, 0]);
    expect(split(10, [40, 40, 20])).toEqual([4, 4, 2]);
    expect(split(7, [0, 0, 100])).toEqual([0, 0, 7]);
    expect(split(0, [33, 47, 20])).toEqual([0, 0, 0]);
    expect(split(5, [0, 0, 0])).toEqual([0, 0, 0]);
    for (let total = 0; total < 40; total++) {
      expect(split(total, [37, 41, 22]).reduce((a, b) => a + b, 0)).toBe(total);
    }
  });

  it('gives every weight at least one while another can spare one', () => {
    // 2.7 and 0.3: the small share still gets one, from the kind that has two or more.
    expect(split(3, [90, 10, 0])).toEqual([2, 1, 0]);
    expect(split(3, [12, 43, 45])).toEqual([1, 1, 1]);
    expect(split(4, [12, 43, 45])).toEqual([1, 1, 2]);
    // Too few to go round: the largest keep theirs.
    expect(split(2, [12, 43, 45])).toEqual([0, 1, 1]);
    expect(split(5, [2, 2, 96])).toEqual([1, 1, 3]);
    expect(split(1, [1, 0, 99])).toEqual([0, 0, 1]);
  });
});

describe('WorkShares', () => {
  it('accepts only whole percent for every kind, together 100', () => {
    expect(isShareTable(DEFAULT)).toBe(true);
    expect(isShareTable({ ...DEFAULT, forage: 16 })).toBe(false);
    expect(isShareTable({ ...DEFAULT, forage: 14.5, tend: 10.5 })).toBe(false);
    expect(isShareTable({ ...DEFAULT, forage: 45, reserve: 0 })).toBe(true);
    expect(isShareTable({ ...DEFAULT, forage: -15, reserve: 60 })).toBe(false);
    // A save from before the whole colony was split (M2-07f) is not a whole table.
    expect(isShareTable({ forage: 40, tend: 40, clean: 20 })).toBe(false);
    const { dig: _dig, ...withoutDig } = DEFAULT;
    expect(isShareTable(withoutDig)).toBe(false);
    expect(isShareTable(null)).toBe(false);
    expect(() => new WorkShares({ ...DEFAULT, forage: 50 })).toThrow(RangeError);
  });

  it('splits the whole colony’s workers by its shares', () => {
    // 12 workers by this split: 1.8, 1.2, 0.6, 0, 0.6, 4.2, 3.6.
    expect(quotas(new WorkShares(DEFAULT), 12)).toEqual([2, 1, 1, 0, 1, 4, 3]);
    expect(quotas(new WorkShares(DEFAULT), 100)).toEqual([15, 10, 5, 0, 5, 35, 30]);
    for (let cap = 0; cap < 60; cap++) {
      expect(quotas(new WorkShares(DEFAULT), cap).reduce((a, b) => a + b, 0)).toBe(cap);
    }
  });

  it('changes, compares, saves and hashes its split', () => {
    const shares = new WorkShares(DEFAULT);
    expect(shares.version).toBe(0);
    expect(shares.equals(DEFAULT)).toBe(true);
    const before = new StateHasher().add(shares).digest();
    const next = { ...DEFAULT, forage: 25, reserve: 20 };
    shares.set(next);
    expect(shares.version).toBe(1);
    expect(shares.of('forage')).toBe(25);
    expect(shares.data()).toEqual(next);
    expect(new StateHasher().add(shares).digest()).not.toBe(before);
    expect(() => shares.set({ ...DEFAULT, forage: 30 })).toThrow(RangeError);
    expect(shares.data()).toEqual(next);
  });
});

describe('WorkShares.quotasIdleDig', () => {
  it('rests the digging share with the reserve, the other works as without it (M3-01)', () => {
    const split = new WorkShares({ ...DEFAULT, dig: 5, reserve: 25 });
    const idle = new Int32Array(SHARE_KINDS.length);
    split.quotasIdleDig(12, idle);
    expect([...idle]).toEqual(quotas(new WorkShares(DEFAULT), 12));
    expect(quotas(split, 12)[3]).toBe(1);
  });
});
