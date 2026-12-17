import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 44 (M4-01b, ADR-0079): the snow on the ground. Every older garden had none, since it
 * never snowed in a save made before the seasons.
 */
export const V43_TO_V44: Migration = {
  from: 43,
  to: 44,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.moisture)) return raw;
    return { ...raw, world: { ...raw.world, moisture: { ...raw.world.moisture, snowMm: 0 } } };
  },
};
