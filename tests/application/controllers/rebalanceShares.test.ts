import { rebalanceShares } from '@application/controllers/rebalanceShares';
import { describe, expect, it } from 'vitest';

describe('rebalanceShares', () => {
  it('moves the other work the opposite way, so the split stays at 100', () => {
    expect(rebalanceShares({ forage: 50, tend: 50 }, 'forage', 70)).toEqual({
      forage: 70,
      tend: 30,
    });
    expect(rebalanceShares({ forage: 100, tend: 0 }, 'forage', 40)).toEqual({
      forage: 40,
      tend: 60,
    });
    expect(rebalanceShares({ forage: 30, tend: 70 }, 'tend', 0)).toEqual({ forage: 100, tend: 0 });
  });

  it('keeps to whole percent within 0…100', () => {
    expect(rebalanceShares({ forage: 50, tend: 50 }, 'tend', 62.6)).toEqual({
      forage: 37,
      tend: 63,
    });
    expect(rebalanceShares({ forage: 50, tend: 50 }, 'tend', 140)).toEqual({
      forage: 0,
      tend: 100,
    });
    expect(rebalanceShares({ forage: 50, tend: 50 }, 'forage', -5)).toEqual({
      forage: 0,
      tend: 100,
    });
  });
});
