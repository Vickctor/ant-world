import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 55 (M8-01a, ADR-0110): the colony keeps the player's direction for its young, the pace
 * of laying. An older save's queen goes on at the usual pace, as she laid before.
 */
export const V54_TO_V55: Migration = {
  from: 54,
  to: 55,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const colony = { ...raw.world.colony, rearing: { pace: 'usual' } };
    return { ...raw, world: { ...raw.world, colony } };
  },
};
