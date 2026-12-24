import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 73 (M8-03, ADR-0147): the rampart and the depots. An older colony has built none. */
export const V72_TO_V73: Migration = {
  from: 72,
  to: 73,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const works = raw.world.colony ? { rampart: null, depots: [], robbedDay: null } : null;
    return { ...raw, world: { ...raw.world, works } };
  },
};
