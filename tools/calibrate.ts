/**
 * The calibration of the time-away labour (M2-05, ADR-0037): the colony's work live and as an
 * absence caught up, from the same save, for 10–300 workers and several seeds. Prints the
 * ratios (away ÷ live) and the haul efficiency that would bring their mean to 1; the numbers
 * go into src/content/balance/away.ts by hand.
 *
 *   node tools/calibrate.ts
 */
import { spawnSync } from 'node:child_process';

const result = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'run', 'tests/scenario/calibration.test.ts', '--reporter=dot'],
  { stdio: 'inherit', env: { ...process.env, HV_CALIBRATE: 'full' } },
);
process.exit(result.status ?? 1);
