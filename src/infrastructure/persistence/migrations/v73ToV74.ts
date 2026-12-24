import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 74 (M8-04, ADR-0148): the nest's second entrance. An older colony has dug none. */
export const V73_TO_V74: Migration = {
  from: 73,
  to: 74,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.works)) return raw;
    const works = { ...raw.world.works, secondEntrance: null };
    return { ...raw, world: { ...raw.world, works } };
  },
};
