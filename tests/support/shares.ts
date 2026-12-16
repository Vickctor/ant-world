import type { ShareTable } from '@domain/labor/WorkShares';
import { V21_TO_V22 } from '@infrastructure/persistence/migrations/v21ToV22';
import { V24_TO_V25 } from '@infrastructure/persistence/migrations/v24ToV25';

/**
 * A whole-colony split (M2-07f) whose outside works keep the ratio `forage : tend : clean`
 * within a new game's 30%, with a new game's scouting, nursing and reserve: what a version 21
 * save with that split loads as (no digging, M3-01). For the tests written before the player
 * split it all.
 */
export function outsideSplit(forage: number, tend: number, clean: number): ShareTable {
  const raw = { directives: { workShares: { forage, tend, clean } } };
  const moved = V24_TO_V25.migrate({ ...(V21_TO_V22.migrate(raw) as object), world: {} }) as {
    directives: { workShares: ShareTable };
  };
  return moved.directives.workShares;
}
