import { HUNT_BALANCE } from '@content/balance/hunt';
import { antsForGoodOdds, FOE_RANKS, huntOdds } from '@domain/hunt/HuntBalance';
import { PREY_KINDS } from '@domain/prey/PreyBalance';
import { describe, expect, it } from 'vitest';

describe('the insects as opponents', () => {
  it.each(PREY_KINDS)('advises the fewest ants with a good chance against a %s', (kind) => {
    const ants = antsForGoodOdds(kind, HUNT_BALANCE);
    expect(huntOdds(kind, ants, HUNT_BALANCE)).toBe('good');
    expect(huntOdds(kind, ants - 1, HUNT_BALANCE)).toBe('risky');
  });

  it('calls an insect tougher the more ants it takes', () => {
    const byNeed = PREY_KINDS.map((kind) => HUNT_BALANCE.kinds[kind]).sort(
      (a, b) => a.need - b.need,
    );
    const ranks = byNeed.map(({ rank }) => FOE_RANKS.indexOf(rank));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(new Set(ranks).size).toBe(FOE_RANKS.length);
  });
});
