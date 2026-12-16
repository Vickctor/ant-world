import { describe, it } from 'vitest';
import { checkSummerWeek, SEEDS } from '../support/summerWeekCheck';

/**
 * A summer week of a player who hunts all through the daily visits (MS-09, ADR-0066): the
 * colony stays within the normal mode's bounds.
 */
describe('a summer week with hunting', () => {
  for (const seed of SEEDS) {
    it(
      `grows within the normal mode's bounds (seed ${seed})`,
      () => checkSummerWeek('normal', seed, true),
      120_000,
    );
  }
});
