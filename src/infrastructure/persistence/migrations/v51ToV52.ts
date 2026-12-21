import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 52 (M5-02h, ADR-0102): the player's directives say whether the tenders may take aphids
 * home as protein. An older save's colony does not: the choice starts off.
 */
export const V51_TO_V52: Migration = {
  from: 51,
  to: 52,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    return { ...raw, directives: { ...raw.directives, eatAphids: false } };
  },
};
