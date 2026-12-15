import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 18 (M2-07b, ADR-0042): the field journal's observations, in the colony's progress. A
 * version 17 game had none: its first three are dealt at its first step after loading.
 */
export const V17_TO_V18: Migration = {
  from: 17,
  to: 18,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.progress)) return raw;
    const observations = { slots: [], made: [], seen: 0, swapDay: null };
    return { ...raw, progress: { ...raw.progress, observations } };
  },
};
