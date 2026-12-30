import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 76 (M8-21, ADR-0165): the player can have the queen eat first in need, and keep more
 * nurses with her. An older colony was asked for neither.
 */
export const V75_TO_V76: Migration = {
  from: 75,
  to: 76,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const { colony } = raw.world;
    if (!isObject(colony.rearing)) return raw;
    const rearing = { ...colony.rearing, queenFirst: false, escort: 0 };
    return { ...raw, world: { ...raw.world, colony: { ...colony, rearing } } };
  },
};
