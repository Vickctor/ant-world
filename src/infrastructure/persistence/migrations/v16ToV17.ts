import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 17 (M2-07, ADR-0041): the colony's progress (its stamps), and the stamps earned during
 * the latest absence. A version 16 game had no stamps: its journal begins at its first step
 * after loading, and its latest absence earned none.
 */
export const V16_TO_V17: Migration = {
  from: 16,
  to: 17,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const chronicle = raw.chronicle;
    if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return { ...raw, progress: null };
    const lastAbsence = { ...chronicle.lastAbsence, stamps: [] };
    return { ...raw, chronicle: { ...chronicle, lastAbsence }, progress: null };
  },
};
