import type { Migration } from './Migration';

/**
 * Every migration, oldest first. Version 1 is the first schema, so there is none yet.
 *
 * Raising SAVE_SCHEMA_VERSION from N to N + 1:
 * 1. export a save of version N into `tests/golden-saves/vN.hvsave` before changing anything;
 * 2. add `vNToVN1.ts` here (`from: N, to: N + 1`), working on raw data only;
 * 3. the golden-save test then loads every older version through the whole chain.
 */
export const MIGRATIONS: readonly Migration[] = [];
