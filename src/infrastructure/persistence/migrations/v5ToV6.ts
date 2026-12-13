import type { Migration } from './Migration';

/** A trip kind nobody has made yet. */
const NO_TRIPS = { meanMs: 0, count: 0 };

/**
 * Schema 6 (M1-07) adds the aphids on the garden's plants and the work of tending them. A
 * version 5 game has no aphids saved: its plants get a new colony each when it loads
 * (ADR-0025). Its work goes on as it was; nobody has tended aphids yet.
 */
export const V5_TO_V6: Migration = {
  from: 5,
  to: 6,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const labor = (world as Record<string, unknown>).labor;
    const work =
      typeof labor === 'object' && labor !== null ? (labor as Record<string, unknown>) : null;
    const trips = work?.trips;
    return {
      ...game,
      world: {
        ...world,
        labor:
          work && typeof trips === 'object' && trips !== null
            ? { ...work, trips: { ...trips, tendAphids: NO_TRIPS } }
            : labor,
        aphids: null,
      },
    };
  },
};
