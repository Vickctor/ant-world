import { describe, expect, it } from 'vitest';
import { summerWeek } from '../support/summerWeek';

/**
 * The first upgrades of a normal colony's summer week (M2-09, ADR-0050). The weeks' bounds,
 * mode by mode, are in `summerWeek.<mode>.test.ts`.
 */
describe('a summer week', () => {
  it('lets a normal colony make its first upgrades within the week', () => {
    const week = summerWeek('normal', 23, ['larvaFeast', 'queenCare']);
    expect(week.levels.larvaFeast).toBeGreaterThanOrEqual(1);
    expect(week.levels.queenCare).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
