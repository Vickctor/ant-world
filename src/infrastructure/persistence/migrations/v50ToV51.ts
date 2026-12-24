import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 51 (M7-02c2c2): the work keeps which of the 20 m forest's regions are lent a fine
 * grid. An older save has none: its ants all walk the coarse grid.
 */
export const V50_TO_V51: Migration = {
  from: 50,
  to: 51,
  migrate(raw) {
    const world = isObject(raw) ? raw.world : null;
    if (!isObject(raw) || !isObject(world) || !isObject(world.labor)) return raw;
    return { ...raw, world: { ...world, labor: { ...world.labor, fine: [] } } };
  },
};
