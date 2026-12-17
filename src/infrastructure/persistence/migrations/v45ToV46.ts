import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 46 (M4-02b, ADR-0081): the aphids' winter eggs. Every plant's aphids keep their eggs
 * for the spring; before the winter came, none.
 */
export const V45_TO_V46: Migration = {
  from: 45,
  to: 46,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !Array.isArray(raw.world.aphids)) return raw;
    const aphids = raw.world.aphids.map((colony) =>
      isObject(colony) ? { ...colony, eggs: 0 } : colony,
    );
    return { ...raw, world: { ...raw.world, aphids } };
  },
};
