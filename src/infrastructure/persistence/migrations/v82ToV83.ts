import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 83 (M8-24, ADR-0183): the waste in the waste chambers. Older nests had none. */
export const V82_TO_V83: Migration = {
  from: 82,
  to: 83,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const { colony } = raw.world;
    if (!isObject(colony.waste)) return raw;
    const waste = { ...colony.waste, apartMg: 0 };
    return { ...raw, world: { ...raw.world, colony: { ...colony, waste } } };
  },
};
