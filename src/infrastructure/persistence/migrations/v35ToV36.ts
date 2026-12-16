import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 36 (MS-04, ADR-0069): what the colony has seen of the garden. A version 35 save did
 * not keep it; its player saw everything, so the game lets the colony know all that is there.
 */
export const V35_TO_V36: Migration = {
  from: 35,
  to: 36,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    return { ...raw, world: { ...raw.world, sight: null } };
  },
};
