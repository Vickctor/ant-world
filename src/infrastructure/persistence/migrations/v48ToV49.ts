import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 49 (M7-02c2, ADR-0096): the sight keeps which of the 20 m forest's regions an ant has
 * been to, packed. An older colony has been to none beyond the 2 m forest, which it knows.
 */
export const V48_TO_V49: Migration = {
  from: 48,
  to: 49,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.sight)) return raw;
    const sight = { ...raw.world.sight, far: '' };
    return { ...raw, world: { ...raw.world, sight } };
  },
};
