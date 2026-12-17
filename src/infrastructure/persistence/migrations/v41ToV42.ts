import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 42 (M3-04, ADR-0077): a new game's nest begins in fresh soil, and a save says how its
 * nest began. Every older one began ready dug, from the hand-drawn nest.
 */
export const V41_TO_V42: Migration = {
  from: 41,
  to: 42,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.config)) return raw;
    return { ...raw, config: { ...raw.config, nest: 'ready' } };
  },
};
