import type { Migration } from './Migration';
import { isObject, type Raw } from './raw';

/** The levels there were before. */
const OLD_LEVELS = 4;

/**
 * Schema 75 (M8-05, ADR-0149): four more growth levels. A colony that had reached all the old
 * ones was held back by none, so it keeps the size it has, its young with it.
 */
export const V74_TO_V75: Migration = {
  from: 74,
  to: 75,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const { colony } = raw.world;
    const { growth } = colony;
    if (!isObject(growth) || growth.level !== OLD_LEVELS) return raw;
    const settled = Math.max(Number(growth.settled) || 0, sizeOf(colony));
    const kept = { ...colony, growth: { ...growth, settled } };
    return { ...raw, world: { ...raw.world, colony: kept } };
  },
};

function sizeOf({ ants, brood }: Raw): number {
  let n = Array.isArray(ants) ? ants.length : 0;
  if (!isObject(brood) || !Array.isArray(brood.cohorts)) return n;
  for (const cohort of brood.cohorts) {
    if (isObject(cohort) && typeof cohort.count === 'number') n += cohort.count;
  }
  return n;
}
