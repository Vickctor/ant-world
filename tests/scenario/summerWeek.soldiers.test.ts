import { describe, expect, it } from 'vitest';
import { summerWeek } from '../support/summerWeek';
import { FULL, SEEDS, type WeekMode } from '../support/summerWeekCheck';

/**
 * The extreme direction for the young (M8-01b, ADR-0110): as many soldiers as the last level
 * allows and plentiful laying, all week. It costs workers, never the colony's stores.
 */
const MODES: readonly WeekMode[] = FULL ? ['kid', 'normal', 'realistic'] : ['normal'];
/** The dearest week measured with seeds 11 and 23 still grew to 61 ants. */
const LEAST_ANTS = 50;

describe('a summer week of many soldiers', () => {
  it.each(MODES.flatMap((mode) => SEEDS.map((seed) => [mode, seed] as const)))(
    'keeps the %s colony fed and growing, seed %i',
    (mode, seed) => {
      const week = summerWeek(mode, seed, [], false, 'plentiful', 'many');
      const ants = week.days.map((day) => day.ants);
      if (FULL) {
        const curve = week.days.map((d) => `${d.ants}/${d.protein}%`).join(' ');
        process.stdout.write(
          `${mode} many soldiers\t${seed}\tants/protein ${curve}\t${week.soldiers} soldiers\n`,
        );
      }
      expect(ants[6]).toBeGreaterThanOrEqual(LEAST_ANTS);
      expect(ants[6]).toBeGreaterThan(ants[3] ?? 0);
      expect([week.emptyProtein, week.emptySugar, week.emptyWater]).toEqual([0, 0, 0]);
    },
    240_000,
  );
});
