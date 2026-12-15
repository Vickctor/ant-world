/**
 * The balance of a summer week (M2-09, ADR-0050): a new colony in every mode, three seeds
 * each, against the targets in tests/scenario/summerWeek.test.ts. Prints the daily ants and
 * protein meter and how often a store ran dry; the numbers live in src/content/balance.
 *
 *   node tools/balance.ts
 */
import { spawnSync } from 'node:child_process';

const result = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'run', 'tests/scenario/summerWeek.test.ts', '--reporter=verbose'],
  { stdio: 'inherit', env: { ...process.env, HV_BALANCE: 'full' } },
);
process.exit(result.status ?? 1);
