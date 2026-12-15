import { describe, it } from 'vitest';
import { checkSummerWeek, SEEDS } from '../support/summerWeekCheck';

/** A summer week in normal mode (M2-09, ADR-0050); the bounds are in `summerWeekCheck`. */
describe('a summer week', () => {
  for (const seed of SEEDS) {
    it(
      `grows within the normal mode's bounds (seed ${seed})`,
      () => checkSummerWeek('normal', seed),
      120_000,
    );
  }
});
