import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 66 (M10-07): the great missions; none is done yet. */
export const V65_TO_V66: Migration = {
  from: 65,
  to: 66,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.progress) || !isObject(raw.progress.missions)) return raw;
    const missions = { ...raw.progress.missions, chain: [], chainSeen: 0 };
    return { ...raw, progress: { ...raw.progress, missions } };
  },
};
