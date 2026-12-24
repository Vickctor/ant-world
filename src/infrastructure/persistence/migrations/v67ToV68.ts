import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 68 (M10-10): the colony's years; an older colony's begin with its next step. */
export const V67_TO_V68: Migration = {
  from: 67,
  to: 68,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.progress)) return raw;
    return { ...raw, progress: { ...raw.progress, year: null } };
  },
};
