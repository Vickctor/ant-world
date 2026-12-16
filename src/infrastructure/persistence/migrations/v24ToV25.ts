import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 25 (M3-01, ADR-0053): digging the player's marks. A version 24 colony's split gets
 * the new digging share at 0% (the player raises it; a new game starts at 5%), its ants no
 * digging trips yet, and its nest nothing marked, nothing begun and no mound.
 */
export const V24_TO_V25: Migration = {
  from: 24,
  to: 25,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world)) return raw;
    const out: Raw = { ...raw };
    const directives = raw.directives;
    if (isObject(directives) && isObject(directives.workShares)) {
      out.directives = { ...directives, workShares: { ...directives.workShares, dig: 0 } };
    }
    const nextWorld: Raw = { ...world };
    const labor = world.labor;
    if (isObject(labor) && isObject(labor.trips)) {
      nextWorld.labor = { ...labor, trips: { ...labor.trips, dig: { meanMs: 0, count: 0 } } };
    }
    nextWorld.digging = isObject(world.colony)
      ? { nextId: 1, marks: [], begun: [], moundMm3: 0 }
      : null;
    out.world = nextWorld;
    return out;
  },
};
