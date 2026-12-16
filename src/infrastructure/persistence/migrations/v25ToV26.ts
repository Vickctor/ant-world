import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 26 (M3-01b, ADR-0054): the mound raises the garden's ground. A version 25 save's
 * ground is the blueprint's: no raised samples, so the world restores a flat raise. The soil
 * carried out before (`world.digging.moundMm3`) stays counted but is not laid on the ground.
 */
export const V25_TO_V26: Migration = {
  from: 25,
  to: 26,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world)) return raw;
    return { ...raw, world: { ...world, mound: null } };
  },
};
