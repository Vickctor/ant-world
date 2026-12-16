import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 30 (MS-05, ADR-0063): the player's rally. None runs in a version 29 save. */
export const V29_TO_V30: Migration = {
  from: 29,
  to: 30,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    return { ...raw, directives: { ...raw.directives, rally: null } };
  },
};
