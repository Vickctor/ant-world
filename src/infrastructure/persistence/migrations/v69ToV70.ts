import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 70 (MJ-01): the foraging grounds; an older garden's are all rested, none chosen. */
export const V69_TO_V70: Migration = {
  from: 69,
  to: 70,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const grounds = raw.world.marks ? { chosen: null, tired: [] } : null;
    return { ...raw, world: { ...raw.world, grounds } };
  },
};
