import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 32 (MS-08, ADR-0065): the garden's living insects. A version 31 save has none: the
 * game lets in those that would be about by now.
 */
export const V31_TO_V32: Migration = {
  from: 31,
  to: 32,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    return { ...raw, world: { ...raw.world, prey: null } };
  },
};
