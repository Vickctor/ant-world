import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 19 (M2-07c, ADR-0043): the colony's story and its days, in the chronicle. A version 18
 * game had neither: its story starts at its first step after loading, with what already holds
 * (its peak, a running famine) taken as known.
 */
export const V18_TO_V19: Migration = {
  from: 18,
  to: 19,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.chronicle)) return raw;
    const watch = {
      day: null,
      worldMs: null,
      hunger: false,
      thirst: false,
      peak: 0,
      hatched: 0,
      departed: 0,
      foods: 0,
      rainMs: 0,
    };
    const story = { entries: [], hidden: [], series: [], watch };
    return { ...raw, chronicle: { ...raw.chronicle, ...story } };
  },
};
