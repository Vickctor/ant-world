import { expect } from 'vitest';
import { calibrationRun, type WorkSample } from './calibration';

/** The calibration's cases and what counts as the same story (M2-05, ADR-0037). */
export const SEEDS = [7, 11, 23];
/**
 * Fifty's seeds are added up, twelve of them (M9): with seed 23 the scouts come upon the food by
 * chance in 6 minutes or in 20, and one run alone strays by 50–70%, before the pool as well. So are
 * the larger colonies' three (M7): with 300 workers and seed 23 the walking scouts came upon the
 * apple in 5 minutes before the rotting log and in 25 after it; eight more seeds held 0.78–1.10.
 */
export const FIFTY = [...SEEDS, 1, 2, 3, 4, 5, 6, 8, 9, 10];
/**
 * Ten workers bring so few loads in half an hour that one run alone strays by 30–50% either way
 * (16 seeds, M3-02b), and three added up still did: over 18 seeds they bring 1.19 × away (M7-04;
 * 1.33 × before it), so their food is held to a looser 35%. Fifty's twelve are added up for them
 * too (M8-21).
 */
export const SMALL: readonly [workers: number, seeds: readonly number[]] = [10, FIFTY];
export const WARM_MINUTES = 10;
export const MINUTES = 30;
/** The colony's state within 25%; the life stories' count of loads, a looser 35%. */
export const TOLERANCE = 0.25;
const LOADS_TOLERANCE = 0.35;
const SMALL_FOOD_TOLERANCE = 0.35;

/** The food brought into the stores (mg). */
const food = (s: WorkSample) => s.sugarMg + s.proteinMg + s.waterMg;
const young = (s: WorkSample) => s.eggs + s.larvae + s.pupae;

function total(samples: readonly WorkSample[]): WorkSample {
  const sum = { ...samples[0] } as Record<keyof WorkSample, number>;
  for (const sample of samples.slice(1)) {
    for (const key of Object.keys(sum) as (keyof WorkSample)[]) sum[key] += sample[key];
  }
  return sum;
}

export function ratio(away: number, live: number): number {
  return live === 0 ? (away === 0 ? 1 : Number.POSITIVE_INFINITY) : away / live;
}

/** The seeds added up, away ÷ live; `young` and `youngLive` are the counts themselves. */
export function labourRatios(workers: number, seeds: readonly number[]) {
  const runs = seeds.map((seed) => calibrationRun(workers, seed, WARM_MINUTES, MINUTES));
  const live = total(runs.map((run) => run.live));
  const away = total(runs.map((run) => run.away));
  return {
    food: ratio(food(away), food(live)),
    sugar: ratio(away.sugarMg, live.sugarMg),
    waste: ratio(away.dumpedMg, live.dumpedMg),
    loads: ratio(away.loads, live.loads),
    feedings: ratio(away.feedings, live.feedings),
    young: young(away),
    youngLive: young(live),
  };
}

export function expectSameLabour(workers: number, r: ReturnType<typeof labourRatios>): void {
  const few = workers === SMALL[0];
  expect(Math.abs(r.food - 1)).toBeLessThanOrEqual(few ? SMALL_FOOD_TOLERANCE : TOLERANCE);
  expect(Math.abs(r.waste - 1)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(r.loads - 1)).toBeLessThanOrEqual(LOADS_TOLERANCE);
  expect(Math.abs(r.feedings - 1)).toBeLessThanOrEqual(TOLERANCE);
  // Within a tenth, or one egg. Ten workers' queen lays about one in half an hour, by when the
  // first protein comes in: counted with the egg under way (M8-25), the absence lays 16–17% more
  // than live play, with the plenty of sugar and without it; whole eggs hid it. So a quarter.
  const strays = few ? TOLERANCE : 0.1;
  expect(Math.abs(r.young - r.youngLive)).toBeLessThanOrEqual(Math.max(1, strays * r.youngLive));
}
