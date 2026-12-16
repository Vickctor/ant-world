import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 35 (MS-22a, ADR-0068): the short missions. In a version 34 save none has been dealt
 * yet; the first three come at the game's next step, and there is no upgrade point.
 */
export const V34_TO_V35: Migration = {
  from: 34,
  to: 35,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.progress)) return raw;
    const missions = { slots: [], recent: [], done: 0, seen: 0, swappedAt: null, points: 0 };
    return { ...raw, progress: { ...raw.progress, missions } };
  },
};
