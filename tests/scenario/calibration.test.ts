import { AWAY_BALANCE } from '@content/balance/away';
import { describe, expect, it } from 'vitest';
import { calibrationRun } from '../support/calibration';
import {
  expectSameLabour,
  FIFTY,
  labourRatios,
  MINUTES,
  ratio,
  SEEDS,
  SMALL,
  TOLERANCE,
  WARM_MINUTES,
} from '../support/calibrationCase';

/**
 * The calibration (M2-05, ADR-0037): from the same save, half an hour of the colony's work
 * live and as an absence caught up must tell the same story, within 25%. The full table
 * (10–300 workers, several seeds) comes from `node tools/calibrate.ts`; the ten workers' everyday
 * run has its own file, `calibrationSmall.test.ts`.
 */
const FULL = process.env.HV_CALIBRATE === 'full';
const CASES: readonly (readonly [workers: number, seeds: readonly number[]])[] = FULL
  ? [SMALL, [50, FIFTY], [150, SEEDS], [300, SEEDS]]
  : [[50, [11]]];
/** The digging's own runs (M3-03): a place marked, the soil carried out compared. */
const DIG_CASES: readonly (readonly [workers: number, seed: number])[] = FULL
  ? [50, 150, 300].flatMap((n) => SEEDS.map((seed) => [n, seed] as const))
  : [[50, 11]];
describe('the time-away labour against the walking ants', () => {
  const ratios: number[] = [];
  const soils: number[] = [];

  for (const [workers, seeds] of CASES) {
    it(`brings in and carries out what they do: ${workers} workers, seed ${seeds.join(' + ')}`, () => {
      const r = labourRatios(workers, seeds);
      ratios.push(r.food);
      if (FULL) {
        const row = Object.entries(r).map(([key, value]) => `${key} ${value.toFixed(2)}`);
        process.stdout.write(`${workers}\t${seeds.join('+')}\t${row.join('\t')}\n`);
      }
      expectSameLabour(workers, r);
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
