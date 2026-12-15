import { describe, expect, it } from 'vitest';
import { summerWeek } from '../support/summerWeek';

/**
 * The balance of a summer week, mode by mode (M2-09, ADR-0050): a new colony of 12 workers
 * left to its default split, visited every morning. `pnpm balance` runs three seeds a mode;
 * `pnpm test` one.
 */
const FULL = process.env.HV_BALANCE === 'full';
const SEEDS = FULL ? [11, 23, 37] : [23];

/** What a mode's week should look like; the meters looked at 63 times (nine a day). */
const TARGETS = {
  // Plenty: the colony nearly fills its nest, and its stores never run dry.
  kid: { antsOnDay7: [160, 280], emptyProtein: 4, emptySugar: 0, surplusSugarMg: 220 },
  // The garden's protein sets the pace: the queen lays less while it is short, and the
  // default split's few foragers start to feel the larger colony's sugar at the week's end.
  normal: { antsOnDay7: [90, 210], emptyProtein: 26, emptySugar: 8, surplusSugarMg: 220 },
  realistic: { antsOnDay7: [90, 210], emptyProtein: 26, emptySugar: 8, surplusSugarMg: 220 },
} as const;

describe('a summer week', () => {
  for (const [mode, target] of Object.entries(TARGETS)) {
    for (const seed of SEEDS) {
      it(`grows within the ${mode} mode's bounds (seed ${seed})`, () => {
        const week = summerWeek(mode as keyof typeof TARGETS, seed);
        const ants = week.days.map((d) => d.ants);
        if (FULL) {
          const curve = week.days.map((d) => `${d.ants}/${d.protein}%`).join(' ');
          process.stdout.write(
            `${mode}\t${seed}\tants/protein ${curve}\tempty protein ${week.emptyProtein}, sugar ${week.emptySugar}, water ${week.emptyWater} of ${week.looks}\n`,
          );
        }
        // The nest's young hatch from the first day, and the colony keeps growing.
        expect(ants[0]).toBeGreaterThan(12);
        expect(ants[2]).toBeGreaterThan(ants[0] ?? 0);
        expect(ants[6]).toBeGreaterThan(ants[3] ?? 0);
        expect(ants[6]).toBeGreaterThanOrEqual(target.antsOnDay7[0]);
        expect(ants[6]).toBeLessThanOrEqual(target.antsOnDay7[1]);
        expect(week.looks).toBe(63);
        expect(week.emptyProtein).toBeLessThanOrEqual(target.emptyProtein);
        expect(week.emptySugar).toBeLessThanOrEqual(target.emptySugar);
        // A summer nest's soil gives the water (ADR-0027).
        expect(week.emptyWater).toBe(0);
        // The sugar no longer piles up beyond any use.
        for (const day of week.days)
          expect(day.surplusSugarMg).toBeLessThanOrEqual(target.surplusSugarMg);
      }, 120_000);
    }
  }

  it('lets a normal colony make its first upgrades within the week', () => {
    const week = summerWeek('normal', 23, ['larvaFeast', 'queenCare']);
    expect(week.upgrades.larvaFeast).toBe('done');
    expect(week.upgrades.queenCare).toBe('done');
  }, 120_000);
});
