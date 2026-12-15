import { AWAY_BALANCE } from '@content/balance/away';
import { describe, expect, it } from 'vitest';
import { calibrationRun, type WorkSample } from '../support/calibration';

/**
 * The calibration (M2-05, ADR-0037): from the same save, half an hour of the colony's work
 * live and as an absence caught up must tell the same story, within 25%. The full table
 * (10–300 workers, several seeds) comes from `node tools/calibrate.ts`.
 */
const FULL = process.env.HV_CALIBRATE === 'full';
const CASES: readonly (readonly [workers: number, seed: number])[] = FULL
  ? [10, 50, 150, 300].flatMap((workers) => [7, 11, 23].map((seed) => [workers, seed] as const))
  : [
      [10, 7],
      [50, 11],
    ];
const WARM_MINUTES = 10;
const MINUTES = 30;
/** The colony's state within 25%; the life stories' count of loads, a looser 35%. */
const TOLERANCE = 0.25;
const LOADS_TOLERANCE = 0.35;

/** The food brought into the stores (mg). */
const food = (s: WorkSample) => s.sugarMg + s.proteinMg + s.waterMg;
const young = (s: WorkSample) => s.eggs + s.larvae + s.pupae;

function ratio(away: number, live: number): number {
  return live === 0 ? (away === 0 ? 1 : Number.POSITIVE_INFINITY) : away / live;
}

describe('the time-away labour against the walking ants', () => {
  const ratios: number[] = [];

  for (const [workers, seed] of CASES) {
    it(`brings in and carries out what they do: ${workers} workers, seed ${seed}`, () => {
      const { live, away } = calibrationRun(workers, seed, WARM_MINUTES, MINUTES);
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
        process.stdout.write(`${workers}\t${seed}\t${row.join('\t')}\n`);
      }
      expect(Math.abs(r.food - 1)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(r.waste - 1)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(r.loads - 1)).toBeLessThanOrEqual(LOADS_TOLERANCE);
      expect(Math.abs(r.feedings - 1)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(r.young - 1)).toBeLessThanOrEqual(0.1);
    }, 300_000);
  }

  it.runIf(FULL)('suggests the haul efficiency', () => {
    const mean = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
    const now = AWAY_BALANCE.efficiency.haul;
    process.stdout.write(
      `\nfood away/live, mean of ${ratios.length}: ${mean.toFixed(3)}; ` +
        `efficiency.haul ${now} → ${(now / mean).toFixed(2)}\n`,
    );
  });
});
