import { StateHasher } from '@domain/core/StateHasher';
import { apportion } from '@domain/labor/apportion';
import { SHARE_KINDS } from '@domain/labor/WorkKind';
import { isCrewTable, isShareTable, type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import { describe, expect, it } from 'vitest';

const DEFAULT: ShareTable = {
  forage: 15,
  tend: 10,
  clean: 5,
  dig: 0,
  scout: 5,
  nurse: 35,
  guard: 0,
  reserve: 30,
};

const crew = (
  forage: number,
  tend: number,
  clean: number,
  dig: number,
  scout: number,
  nurse: number,
  reserve: number,
): ShareTable => ({ forage, tend, clean, dig, scout, nurse, guard: 0, reserve });
const NOBODY = crew(0, 0, 0, 0, 0, 0, 0);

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
  it('accepts a whole number for every kind, not all 0', () => {
    expect(isShareTable(DEFAULT)).toBe(true);
    expect(isShareTable({ ...DEFAULT, forage: 3 })).toBe(true);
    expect(isShareTable({ ...DEFAULT, forage: 14.5, tend: 10.5 })).toBe(false);
    expect(isShareTable({ ...DEFAULT, forage: -15, reserve: 60 })).toBe(false);
    // A save from before the whole colony was split (M2-07f) is not a whole table.
    expect(isShareTable({ forage: 40, tend: 40, clean: 20 })).toBe(false);
    const { dig: _dig, ...withoutDig } = DEFAULT;
    expect(isShareTable(withoutDig)).toBe(false);
    expect(isShareTable(null)).toBe(false);
    expect(isShareTable(NOBODY)).toBe(false);
    expect(isCrewTable(NOBODY)).toBe(true);
    expect(() => new WorkShares(NOBODY)).toThrow(RangeError);
    expect(() => new WorkShares(DEFAULT, { ...NOBODY, dig: -1 })).toThrow(RangeError);
  });

  it('splits the whole colony’s workers by its shares', () => {
    // 12 workers by this split: 1.8, 1.2, 0.6, 0, 0.6, 4.2, 3.6.
    expect(quotas(new WorkShares(DEFAULT), 12)).toEqual([2, 1, 1, 0, 1, 4, 0, 3]);
    expect(quotas(new WorkShares(DEFAULT), 100)).toEqual([15, 10, 5, 0, 5, 35, 0, 30]);
    for (let cap = 0; cap < 60; cap++) {
      expect(quotas(new WorkShares(DEFAULT), cap).reduce((a, b) => a + b, 0)).toBe(cap);
    }
  });

  it('changes, saves and hashes its split', () => {
    const shares = new WorkShares(DEFAULT);
    expect(shares.version).toBe(0);
    expect(shares.crew()).toBeNull();
    const ratioOnly = new StateHasher().add(shares).digest();
    shares.fit(12);
    expect(shares.version).toBe(1);
    expect(shares.crew()).toEqual(crew(2, 1, 1, 0, 1, 4, 3));
    expect(shares.of('nurse')).toBe(4);
    const counted = new StateHasher().add(shares).digest();
    expect(counted).not.toBe(ratioOnly);
    shares.fit(12);
    expect(shares.version).toBe(1);
    const loaded = new WorkShares(shares.ratio(), shares.crew());
    expect(new StateHasher().add(loaded).digest()).toBe(counted);
    expect(() => shares.set({ ...DEFAULT, forage: 0.5 })).toThrow(RangeError);
    expect(shares.ratio()).toEqual(DEFAULT);
  });
});

describe('WorkShares.assign (MS-01b)', () => {
  it('takes from the free workers and gives back to them, the other works as they were', () => {
    const shares = new WorkShares(DEFAULT);
    expect(shares.assign('forage', 4, 12)).toBe(true);
    expect(shares.crew()).toEqual(crew(4, 1, 1, 0, 1, 4, 1));
    expect(shares.assign('nurse', 1, 12)).toBe(true);
    expect(shares.crew()).toEqual(crew(4, 1, 1, 0, 1, 1, 4));
    // More than there are free: all of them, and then no more.
    expect(shares.assign('dig', 50, 12)).toBe(true);
    expect(shares.crew()).toEqual(crew(4, 1, 1, 4, 1, 1, 0));
    expect(shares.assign('tend', 2, 12)).toBe(false);
    expect(shares.assign('reserve', 5, 12)).toBe(false);
    expect(shares.ratio()).toEqual(shares.crew());
  });

  it('leaves a work at 0 alone however the colony grows', () => {
    const shares = new WorkShares(DEFAULT);
    shares.assign('clean', 0, 12);
    shares.fit(200);
    expect(shares.of('clean')).toBe(0);
  });
});

describe('WorkShares.fit (MS-01b)', () => {
  it('shares newcomers out by the split, the free ones too, and moves nobody', () => {
    const start = crew(6, 3, 0, 0, 3, 6, 2);
    const shares = new WorkShares(start, start);
    let last = shares.crew();
    for (let workers = 21; workers <= 40; workers++) {
      shares.fit(workers);
      const next = shares.crew();
      for (const kind of SHARE_KINDS) {
        expect(next?.[kind]).toBeGreaterThanOrEqual(last?.[kind] ?? 0);
      }
      last = next;
    }
    expect(last).toEqual(crew(12, 6, 0, 0, 6, 12, 4));
    // All at once ends the same (the time away takes long steps).
    const away = new WorkShares(start, start);
    away.fit(40);
    expect(away.crew()).toEqual(last);
  });

  it('makes up for the lost from the free ones, then from all by the split', () => {
    const start = crew(3, 2, 1, 0, 1, 5, 2);
    const shares = new WorkShares(start, start);
    shares.fit(12);
    expect(shares.crew()).toEqual(crew(3, 2, 1, 0, 1, 5, 0));
    shares.fit(9);
    expect(shares.crew()).toEqual(crew(2, 1, 1, 0, 1, 4, 0));
    const away = new WorkShares(start, start);
    away.fit(9);
    expect(away.crew()).toEqual(shares.crew());
    // The split itself is kept: the colony grown back has it again.
    shares.fit(14);
    expect(shares.crew()).toEqual(start);
    shares.fit(0);
    expect(shares.crew()).toEqual(NOBODY);
  });

  it('keeps the split of a colony that shrinks to a fraction (ADR-0189)', () => {
    const start = crew(16, 10, 7, 26, 6, 36, 6);
    const shares = new WorkShares(start, start);
    for (let workers = 107; workers >= 28; workers--) shares.fit(workers);
    const left = shares.crew();
    expect(left?.nurse).toBeGreaterThanOrEqual(8);
    expect(left?.forage).toBeGreaterThanOrEqual(4);
    expect(left?.clean).toBeLessThanOrEqual(2);
  });

  it('counts for a query as it would fit, without changing', () => {
    const shares = new WorkShares(DEFAULT);
    expect(shares.crewOf(12)).toEqual(crew(2, 1, 1, 0, 1, 4, 3));
    expect(shares.crew()).toBeNull();
  });
});

describe('WorkShares.quotasIdleDig', () => {
  it('rests the diggers with the reserve, the other works as they are (M3-01)', () => {
    const split = new WorkShares({ ...DEFAULT, dig: 5, reserve: 25 });
    const idle = new Int32Array(SHARE_KINDS.length);
    expect(quotas(split, 12)).toEqual([2, 1, 1, 1, 1, 4, 0, 2]);
    split.quotasIdleDig(12, idle);
    expect([...idle]).toEqual([2, 1, 1, 0, 1, 4, 0, 3]);
  });
});
