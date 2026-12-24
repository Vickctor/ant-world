import { expect } from 'vitest';
import { summerWeek } from './summerWeek';

/**
 * The balance of a summer week, mode by mode (M2-09, ADR-0050): a new colony of 12 workers
 * left to its default split, visited every morning. `pnpm balance` runs three seeds a mode;
 * `pnpm test` one. Each mode has its own test file, so that the weeks run side by side.
 */
export const FULL = process.env.HV_BALANCE === 'full';
export const SEEDS = FULL ? [11, 23, 37] : [23];

/** What a mode's week should look like; the meters looked at 63 times (nine a day). */
export const TARGETS = {
  // Plenty: the colony nearly fills its nest, and its stores never run dry.
  kid: { antsOnDay7: [160, 280], emptyProtein: 4, emptySugar: 0, surplusSugarMg: 220 },
  // The garden's protein sets the pace: the queen lays less while it is short, and the
  // default split's few foragers start to feel the larger colony's sugar at the week's end;
  // rain washing aphids off costs a wet week 3 more empty looks (6 → 9, ADR-0057),
  // and the ladybird larvae at the aphids 2 more (9 → 11, ADR-0065).
  // Since M5-02f (ADR-0093) the clearing's sugar falls from its strawberries, a raspberry and a
  // wild apple instead of apple slices and crumbs: no empty sugar, day 7 a few ants either way
  // (89 with seed 23), so from 85. Since M7-02c2b (ADR-0098) food falls round the regions the
  // scouts know in the 20 m forest: more protein, but a brood wave may hatch a day later
  // (seeds 11/23/37: 115/80/79 on day 7, 106/90/80 without it), so from 75.
  // Since MJ-01 (ADR-0143) the ground tires, and the player sends the gatherers to the richest
  // known one every morning (seeds 11/23/37: 107/86/60), so from 55.
  normal: { antsOnDay7: [55, 210], emptyProtein: 26, emptySugar: 12, surplusSugarMg: 220 },
  // More showers since M5-02d (ADR-0092) keep the realistic colony in longer: day 7 from 75.
  // Since M10-08 (ADR-0138) a flooded chamber weakens the queen, who then lays less (seed 23:
  // 74 on day 7), so from 73.
  // Since MJ-01 as the normal one (91/71/51), so from 45.
  realistic: { antsOnDay7: [45, 210], emptyProtein: 26, emptySugar: 12, surplusSugarMg: 220 },
} as const;

export type WeekMode = keyof typeof TARGETS;

/** Plays `mode`'s week with `seed` and checks it against the mode's bounds. */
export function checkSummerWeek(mode: WeekMode, seed: number, hunter = false): void {
  const target = TARGETS[mode];
  const week = summerWeek(mode, seed, [], hunter);
  const ants = week.days.map((d) => d.ants);
  if (FULL) {
    const curve = week.days.map((d) => `${d.ants}/${d.protein}%`).join(' ');
    process.stdout.write(
      `${mode}${hunter ? ` hunting (${week.kills} killed)` : ''}\t${seed}\tants/protein ${curve}\tempty protein ${week.emptyProtein}, sugar ${week.emptySugar}, water ${week.emptyWater} of ${week.looks}\n`,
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
}
