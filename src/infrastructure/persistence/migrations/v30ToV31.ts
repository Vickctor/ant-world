import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 31 (MS-08, ADR-0064): the garden's living insects. A version 30 save has none: the
 * game lets in those that would be about by now.
 */
export const V30_TO_V31: Migration = {
  from: 30,
  to: 31,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    return { ...raw, world: { ...raw.world, prey: null } };
  },
};
