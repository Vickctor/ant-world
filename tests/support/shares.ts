import type { SimulationPort } from '@application/SimulationPort';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { SHARE_KINDS } from '@domain/labor/WorkKind';
import { type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import type { Command } from '@domain/sim/Command';
import { V21_TO_V22 } from '@infrastructure/persistence/migrations/v21ToV22';
import { V24_TO_V25 } from '@infrastructure/persistence/migrations/v24ToV25';
import { V37_TO_V38 } from '@infrastructure/persistence/migrations/v37ToV38';

/**
 * A whole-colony split (M2-07f) whose outside works keep the ratio `forage : tend : clean`
 * within a new game's 30%, with a new game's scouting, nursing and reserve: what a version 21
 * save with that split loads as (no digging, M3-01; no guard, MS-10). For the tests written before the player
 * split it all.
 */
export function outsideSplit(forage: number, tend: number, clean: number): ShareTable {
  const raw = { directives: { workShares: { forage, tend, clean } } };
  const dug = V24_TO_V25.migrate({ ...(V21_TO_V22.migrate(raw) as object), world: {} });
  const moved = V37_TO_V38.migrate(dug) as {
    directives: { workShares: ShareTable };
  };
  return moved.directives.workShares;
}

/** What a new game's split gives work to. */
const WAS = DIRECTIVES_BALANCE.defaultShares;

/** The commands that assign `workers` by the ratio `split` (MS-01b), as a player would by hand. */
export function assignments(split: ShareTable, workers: number): Command[] {
  const crew = new WorkShares(split).crewOf(workers);
  // Nobody stands guard in these splits (MS-10): setting none again would be turned down.
  const works = SHARE_KINDS.filter((kind) => kind !== 'reserve' && crew[kind] + WAS[kind] > 0);
  // All back to the free ones first, so that each then finds enough of them.
  return [
    ...works.map((kind): Command => ({ type: 'AssignWorkers', kind, count: 0 })),
    ...works.map((kind): Command => ({ type: 'AssignWorkers', kind, count: crew[kind] })),
  ];
}

/** Splits the running game's workers by the ratio `split`, from its next tick. */
export function assignSplit(port: SimulationPort, split: ShareTable): void {
  const ants = port.query({ type: 'Colony' })?.ants ?? [];
  const workers = ants.filter((ant) => ant.caste === 'worker').length;
  for (const command of assignments(split, workers)) port.send(command);
}
