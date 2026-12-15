import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 16 (M2-06b, ADR-0039): the directives keep a decision note's running shift. A
 * version 15 game had no notes, so none runs.
 */
export const V15_TO_V16: Migration = {
  from: 15,
  to: 16,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    return { ...raw, directives: { ...raw.directives, shift: null } };
  },
};
