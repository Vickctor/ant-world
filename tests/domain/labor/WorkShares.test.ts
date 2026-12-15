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
    expect(isShareTable({ forage: 40, tend: 40, clean: 20 })).toBe(true);
    expect(isShareTable({ forage: 100, tend: 0, clean: 0 })).toBe(true);
    expect(isShareTable({ forage: 60, tend: 50, clean: 0 })).toBe(false);
    expect(isShareTable({ forage: 50.5, tend: 29.5, clean: 20 })).toBe(false);
    expect(isShareTable({ forage: 110, tend: -10, clean: 0 })).toBe(false);
    // A save from before cleaning (M1-10) is not a whole table.
    expect(isShareTable({ forage: 50, tend: 50 })).toBe(false);
    expect(isShareTable({ forage: 50, tend: 50, clean: 0, dig: 0 })).toBe(false);
    expect(isShareTable(null)).toBe(false);
    expect(() => new WorkShares({ forage: 70, tend: 70, clean: 0 })).toThrow(RangeError);
  });

  it('splits the workers by the largest remainders, nothing to a kind at 0%', () => {
    expect(quotas(new WorkShares({ forage: 50, tend: 50, clean: 0 }), 6)).toEqual([3, 3, 0]);
    // 3 × 0.5 = 1.5 each: the tie goes to the earlier kind.
    expect(quotas(new WorkShares({ forage: 50, tend: 50, clean: 0 }), 3)).toEqual([2, 1, 0]);
    expect(quotas(new WorkShares({ forage: 40, tend: 40, clean: 20 }), 10)).toEqual([4, 4, 2]);
    expect(quotas(new WorkShares({ forage: 40, tend: 40, clean: 20 }), 3)).toEqual([1, 1, 1]);
    // 2.7 and 0.3: the small share still gets one, from the kind that has two or more.
    expect(quotas(new WorkShares({ forage: 90, tend: 10, clean: 0 }), 3)).toEqual([2, 1, 0]);
    expect(quotas(new WorkShares({ forage: 0, tend: 0, clean: 100 }), 7)).toEqual([0, 0, 7]);
    expect(quotas(new WorkShares({ forage: 33, tend: 47, clean: 20 }), 0)).toEqual([0, 0, 0]);
    for (let cap = 0; cap < 40; cap++) {
      const [a = 0, b = 0, c = 0] = quotas(
        new WorkShares({ forage: 37, tend: 41, clean: 22 }),
        cap,
      );
      expect(a + b + c).toBe(cap);
    }
  });

  it('gives every kind with a share at least one worker while another can spare one', () => {
    // The owner's panel: 3 workers outside but the scout, 12 / 43 / 45%.
    expect(quotas(new WorkShares({ forage: 12, tend: 43, clean: 45 }), 3)).toEqual([1, 1, 1]);
    expect(quotas(new WorkShares({ forage: 12, tend: 43, clean: 45 }), 4)).toEqual([1, 1, 2]);
    // Too few to go round: the largest shares keep theirs.
    expect(quotas(new WorkShares({ forage: 12, tend: 43, clean: 45 }), 2)).toEqual([0, 1, 1]);
    expect(quotas(new WorkShares({ forage: 2, tend: 2, clean: 96 }), 5)).toEqual([1, 1, 3]);
    expect(quotas(new WorkShares({ forage: 1, tend: 0, clean: 99 }), 1)).toEqual([0, 0, 1]);
  });

  it('changes, compares, saves and hashes its split', () => {
    const shares = new WorkShares({ forage: 40, tend: 40, clean: 20 });
    expect(shares.version).toBe(0);
    expect(shares.equals({ forage: 40, tend: 40, clean: 20 })).toBe(true);
    const before = new StateHasher().add(shares).digest();
    shares.set({ forage: 30, tend: 50, clean: 20 });
    expect(shares.version).toBe(1);
    expect(shares.of('tend')).toBe(50);
    expect(shares.data()).toEqual({ forage: 30, tend: 50, clean: 20 });
    expect(new StateHasher().add(shares).digest()).not.toBe(before);
    expect(() => shares.set({ forage: 30, tend: 30, clean: 30 })).toThrow(RangeError);
    expect(shares.data()).toEqual({ forage: 30, tend: 50, clean: 20 });
  });
});
