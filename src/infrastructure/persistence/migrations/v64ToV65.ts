import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Where the colony's one choice applied: every plant there could be aphids on. */
const PLANTS = [0, 1, 2];

/**
 * Schema 65 (M10-05): eating aphids is chosen colony by colony, not once for all; a game that
 * allowed it allows it at every plant.
 */
export const V64_TO_V65: Migration = {
  from: 64,
  to: 65,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    const { eatAphids, ...directives } = raw.directives;
    return {
      ...raw,
      directives: { ...directives, aphidEating: eatAphids === true ? [...PLANTS] : [] },
    };
  },
};
