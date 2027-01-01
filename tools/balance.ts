/**
 * The game's balance, played by a simulated player.
 *
 * A summer week (M2-09, ADR-0050): a new colony in every mode, three seeds each, against the
 * targets in tests/support/summerWeekCheck.ts; about a minute. `game`: whole games from fresh
 * soil to the nuptial flight (M11-05, ADR-0189), against tests/support/wholeGameCheck.ts; about
 * twenty minutes. The numbers live in src/content/balance.
 *
 *   node tools/balance.ts [game]
 */
import { spawnSync } from 'node:child_process';

const game = process.argv.includes('game');
const [suite, mode] = game ? ['wholeGame', 'game'] : ['summerWeek', 'full'];
const result = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'run', `tests/scenario/${suite}`, '--reporter=verbose', '--maxWorkers=3'],
  { stdio: 'inherit', env: { ...process.env, HV_BALANCE: mode } },
);
process.exit(result.status ?? 1);
