import { StateHasher } from '@domain/core/StateHasher';
import { WORK_KINDS } from '@domain/labor/WorkKind';
import { isShareTable, WorkShares } from '@domain/labor/WorkShares';
import { describe, expect, it } from 'vitest';

const quotas = (shares: WorkShares, cap: number) => {
  const out = new Int32Array(WORK_KINDS.length);
  shares.quotas(cap, out);
  return [...out];
};

describe('WorkShares', () => {
  it('accepts only whole percent for every kind, together 100', () => {
    expect(isShareTable({ forage: 50, tend: 50 })).toBe(true);
    expect(isShareTable({ forage: 100, tend: 0 })).toBe(true);
    expect(isShareTable({ forage: 60, tend: 50 })).toBe(false);
    expect(isShareTable({ forage: 50.5, tend: 49.5 })).toBe(false);
    expect(isShareTable({ forage: 110, tend: -10 })).toBe(false);
    expect(isShareTable({ forage: 100 })).toBe(false);
    expect(isShareTable({ forage: 50, tend: 50, dig: 0 })).toBe(false);
    expect(isShareTable(null)).toBe(false);
    expect(() => new WorkShares({ forage: 70, tend: 70 })).toThrow(RangeError);
  });

  it('splits the workers by the largest remainders, nothing to a kind at 0%', () => {
    expect(quotas(new WorkShares({ forage: 50, tend: 50 }), 6)).toEqual([3, 3]);
    // 3 × 0.5 = 1.5 each: the tie goes to the earlier kind.
    expect(quotas(new WorkShares({ forage: 50, tend: 50 }), 3)).toEqual([2, 1]);
    expect(quotas(new WorkShares({ forage: 80, tend: 20 }), 6)).toEqual([5, 1]);
    expect(quotas(new WorkShares({ forage: 90, tend: 10 }), 3)).toEqual([3, 0]);
    expect(quotas(new WorkShares({ forage: 0, tend: 100 }), 7)).toEqual([0, 7]);
    expect(quotas(new WorkShares({ forage: 33, tend: 67 }), 0)).toEqual([0, 0]);
    for (let cap = 0; cap < 40; cap++) {
      const [a = 0, b = 0] = quotas(new WorkShares({ forage: 37, tend: 63 }), cap);
      expect(a + b).toBe(cap);
    }
  });

  it('changes, compares, saves and hashes its split', () => {
    const shares = new WorkShares({ forage: 50, tend: 50 });
    expect(shares.version).toBe(0);
    expect(shares.equals({ forage: 50, tend: 50 })).toBe(true);
    const before = new StateHasher().add(shares).digest();
    shares.set({ forage: 30, tend: 70 });
    expect(shares.version).toBe(1);
    expect(shares.of('tend')).toBe(70);
    expect(shares.data()).toEqual({ forage: 30, tend: 70 });
    expect(new StateHasher().add(shares).digest()).not.toBe(before);
    expect(() => shares.set({ forage: 30, tend: 30 })).toThrow(RangeError);
    expect(shares.data()).toEqual({ forage: 30, tend: 70 });
  });
});
