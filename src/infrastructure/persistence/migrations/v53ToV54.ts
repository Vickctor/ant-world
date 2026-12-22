import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 54 (M5-05b, ADR-0107): the treasury also keeps the rare prey's chitin. An older save's
 * colony has none; its other materials stay.
 */
export const V53_TO_V54: Migration = {
  from: 53,
  to: 54,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const old = raw.world.colony;
    if (!isObject(old.treasury)) return raw;
    const colony = { ...old, treasury: { ...old.treasury, chitin: 0 } };
    return { ...raw, world: { ...raw.world, colony } };
  },
};
