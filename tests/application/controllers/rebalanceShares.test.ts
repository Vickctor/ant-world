import { rebalanceShares } from '@application/controllers/rebalanceShares';
import { describe, expect, it } from 'vitest';

const DEFAULT = { forage: 15, tend: 10, clean: 5, scout: 5, nurse: 35, reserve: 30 };

describe('rebalanceShares', () => {
  it('moves the other kinds the opposite way, in proportion, so the split stays at 100', () => {
    expect(rebalanceShares(DEFAULT, 'forage', 36)).toEqual({
      forage: 36,
      tend: 7,
      clean: 4,
      scout: 4,
      nurse: 26,
      reserve: 23,
    });
    expect(rebalanceShares(DEFAULT, 'reserve', 0)).toEqual({
      forage: 22,
      tend: 14,
      clean: 7,
      scout: 7,
      nurse: 50,
      reserve: 0,
    });
    const all = { forage: 100, tend: 0, clean: 0, scout: 0, nurse: 0, reserve: 0 };
    expect(rebalanceShares(all, 'forage', 50)).toEqual({
      forage: 50,
      tend: 10,
      clean: 10,
      scout: 10,
      nurse: 10,
      reserve: 10,
    });
  });

  it('keeps to whole percent within 0…100', () => {
    expect(rebalanceShares(DEFAULT, 'nurse', 140)).toEqual({
      forage: 0,
      tend: 0,
      clean: 0,
      scout: 0,
      nurse: 100,
      reserve: 0,
    });
    const moved = rebalanceShares(DEFAULT, 'tend', 12.6);
    expect(moved.tend).toBe(13);
    expect(Object.values(moved).reduce((a, b) => a + b, 0)).toBe(100);
  });
});
