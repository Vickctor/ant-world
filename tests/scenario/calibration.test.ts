import { AWAY_BALANCE } from '@content/balance/away';
import { describe, expect, it } from 'vitest';
import { calibrationRun, type WorkSample } from '../support/calibration';

/**
 * The calibration (M2-05, ADR-0037): from the same save, half an hour of the colony's work
 * live and as an absence caught up must tell the same story, within 25%. The full table
 * (10–300 workers, several seeds) comes from `node tools/calibrate.ts`.
 */
const FULL = process.env.HV_CALIBRATE === 'full';
const SEEDS = [7, 11, 23];
/**
 * Fifty's seeds are added up, twelve of them (M9): with seed 23 the scouts come upon the food by
 * chance in 6 minutes or in 20, and one run alone strays by 50–70%, before the pool as well. So are
 * the larger colonies' three (M7): with 300 workers and seed 23 the walking scouts came upon the
 * apple in 5 minutes before the rotting log and in 25 after it; eight more seeds held 0.78–1.10.
 */
const FIFTY = [...SEEDS, 1, 2, 3, 4, 5, 6, 8, 9, 10];
/**
 * Ten workers bring so few loads in half an hour that one run alone strays by 30–50% either way
 * (16 seeds, M3-02b), and three added up still did: over 18 seeds they bring 1.19 × away (M7-04;
 * 1.33 × before it), so their food is held to a looser 35%. Fifty's twelve are added up for them
 * too (M8-21).
 */
const SMALL: readonly [workers: number, seeds: readonly number[]] = [10, FIFTY];
const CASES: readonly (readonly [workers: number, seeds: readonly number[]])[] = FULL
  ? [SMALL, [50, FIFTY], [150, SEEDS], [300, SEEDS]]
  : [SMALL, [50, [11]]];
/** The digging's own runs (M3-03): a place marked, the soil carried out compared. */
const DIG_CASES: readonly (readonly [workers: number, seed: number])[] = FULL
  ? [50, 150, 300].flatMap((n) => SEEDS.map((seed) => [n, seed] as const))
  : [[50, 11]];
const WARM_MINUTES = 10;
const MINUTES = 30;
/** The colony's state within 25%; the life stories' count of loads, a looser 35%. */
const TOLERANCE = 0.25;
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

function ratio(away: number, live: number): number {
  return live === 0 ? (away === 0 ? 1 : Number.POSITIVE_INFINITY) : away / live;
}

describe('the time-away labour against the walking ants', () => {
  const ratios: number[] = [];
  const soils: number[] = [];

  for (const [workers, seeds] of CASES) {
    it(`brings in and carries out what they do: ${workers} workers, seed ${seeds.join(' + ')}`, () => {
      const runs = seeds.map((seed) => calibrationRun(workers, seed, WARM_MINUTES, MINUTES));
      const live = total(runs.map((run) => run.live));
      const away = total(runs.map((run) => run.away));
      const r = {
        food: ratio(food(away), food(live)),
        sugar: ratio(away.sugarMg, live.sugarMg),
        waste: ratio(away.dumpedMg, live.dumpedMg),
        loads: ratio(away.loads, live.loads),
        feedings: ratio(away.feedings, live.feedings),
        young: ratio(young(away), young(live)),
      };
      ratios.push(r.food);
      if (FULL) {
        const row = Object.entries(r).map(([key, value]) => `${key} ${value.toFixed(2)}`);
        process.stdout.write(`${workers}\t${seeds.join('+')}\t${row.join('\t')}\n`);
      }
      const few = workers === SMALL[0];
      expect(Math.abs(r.food - 1)).toBeLessThanOrEqual(few ? SMALL_FOOD_TOLERANCE : TOLERANCE);
      expect(Math.abs(r.waste - 1)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(r.loads - 1)).toBeLessThanOrEqual(LOADS_TOLERANCE);
      expect(Math.abs(r.feedings - 1)).toBeLessThanOrEqual(TOLERANCE);
      // Within a tenth, or one egg: ten workers' queen lays about one in half an hour, fewer in
      // a cool chamber (M4-02), so one egg either way is the step's rounding, not the labour.
      const youngLive = young(live);
      expect(Math.abs(young(away) - youngLive)).toBeLessThanOrEqual(Math.max(1, 0.1 * youngLive));
    }, 300_000);
  }

  for (const [workers, seed] of DIG_CASES) {
    it(`digs what they dig: ${workers} workers, seed ${seed} (M3-03)`, () => {
      const { live, away } = calibrationRun(workers, seed, WARM_MINUTES, MINUTES, true);
      const soil = ratio(away.soilMm3, live.soilMm3);
      soils.push(soil);
      if (FULL) process.stdout.write(`dig ${workers}\t${seed}\tsoil ${soil.toFixed(2)}\n`);
      expect(live.soilMm3).toBeGreaterThan(0);
      expect(Math.abs(soil - 1)).toBeLessThanOrEqual(TOLERANCE);
    }, 300_000);
  }

  it.runIf(FULL)('suggests the dig efficiency', () => {
    const mean = soils.reduce((sum, r) => sum + r, 0) / soils.length;
    const now = AWAY_BALANCE.efficiency.dig;
    process.stdout.write(
      `\nsoil away/live, mean of ${soils.length}: ${mean.toFixed(3)}; ` +
        `efficiency.dig ${now} → ${(now / mean).toFixed(2)}\n`,
    );
  });

  it.runIf(FULL)('suggests the haul efficiency', () => {
    const mean = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
    const now = AWAY_BALANCE.efficiency.haul;
    process.stdout.write(
      `\nfood away/live, mean of ${ratios.length}: ${mean.toFixed(3)}; ` +
        `efficiency.haul ${now} → ${(now / mean).toFixed(2)}\n`,
    );
  });
});
