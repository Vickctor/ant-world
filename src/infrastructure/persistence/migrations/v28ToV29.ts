import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 29 (MS-01b, ADR-0062): the split counts whole workers. A version 28 colony has its
 * percents, which stay as the ratio; its workers are counted out by them at the first step.
 */
export const V28_TO_V29: Migration = {
  from: 28,
  to: 29,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    return { ...raw, directives: { ...raw.directives, crew: null } };
  },
};
