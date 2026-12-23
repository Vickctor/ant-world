import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 61 (M10-01): the aphids' eggs kept in the nest. An older colony has carried none in:
 * its eggs stay out on their plants until the tenders fetch them.
 */
export const V60_TO_V61: Migration = {
  from: 60,
  to: 61,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !Array.isArray(raw.world.aphids)) return raw;
    const aphids = raw.world.aphids.map((colony) =>
      isObject(colony) ? { ...colony, stored: 0 } : colony,
    );
    return { ...raw, world: { ...raw.world, aphids } };
  },
};
