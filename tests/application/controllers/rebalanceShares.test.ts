import { rebalanceShares } from '@application/controllers/rebalanceShares';
import { describe, expect, it } from 'vitest';

describe('rebalanceShares', () => {
  it('moves the other works the opposite way, in proportion, so the split stays at 100', () => {
    expect(rebalanceShares({ forage: 40, tend: 40, clean: 20 }, 'forage', 60)).toEqual({
      forage: 60,
      tend: 27,
      clean: 13,
    });
    expect(rebalanceShares({ forage: 100, tend: 0, clean: 0 }, 'forage', 40)).toEqual({
      forage: 40,
      tend: 30,
      clean: 30,
    });
    expect(rebalanceShares({ forage: 30, tend: 50, clean: 20 }, 'tend', 0)).toEqual({
      forage: 60,
      tend: 0,
      clean: 40,
    });
    expect(rebalanceShares({ forage: 40, tend: 40, clean: 20 }, 'clean', 0)).toEqual({
      forage: 50,
      tend: 50,
      clean: 0,
    });
  });

  it('keeps to whole percent within 0…100', () => {
    expect(rebalanceShares({ forage: 50, tend: 50, clean: 0 }, 'tend', 62.6)).toEqual({
      forage: 37,
      tend: 63,
      clean: 0,
    });
    expect(rebalanceShares({ forage: 40, tend: 40, clean: 20 }, 'clean', 140)).toEqual({
      forage: 0,
      tend: 0,
      clean: 100,
    });
    expect(rebalanceShares({ forage: 40, tend: 40, clean: 20 }, 'forage', -5)).toEqual({
      forage: 0,
      tend: 67,
      clean: 33,
    });
  });
});
