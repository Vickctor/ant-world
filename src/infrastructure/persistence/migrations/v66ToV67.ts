import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 67 (M10-08): the successor being raised; no older game has one. */
export const V66_TO_V67: Migration = {
  from: 66,
  to: 67,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const colony = { ...raw.world.colony, succession: null };
    return { ...raw, world: { ...raw.world, colony } };
  },
};
