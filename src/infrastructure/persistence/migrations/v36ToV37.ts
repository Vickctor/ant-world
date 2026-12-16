import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 37 (MS-06, ADR-0070): the player's pheromone trails; a version 36 save has none. */
export const V36_TO_V37: Migration = {
  from: 36,
  to: 37,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    return { ...raw, directives: { ...raw.directives, trails: [] } };
  },
};
