import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 59 (M7-06, ADR-0130): the web spider. An older garden has met none yet. */
export const V58_TO_V59: Migration = {
  from: 58,
  to: 59,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const webs = raw.world.story ? { nextDay: null, nextId: 1, web: null } : null;
    return { ...raw, world: { ...raw.world, webs } };
  },
};
