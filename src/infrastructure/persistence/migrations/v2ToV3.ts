import type { Migration } from './Migration';

/**
 * Schema 3 (M1-04) adds the colony's food stores. A version 2 colony had none: it gets
 * `null`, and the game fills in the starting reserve when it loads it (ADR-0022).
 */
export const V2_TO_V3: Migration = {
  from: 2,
  to: 3,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const colony = (world as Record<string, unknown>).colony;
    if (typeof colony !== 'object' || colony === null) return raw;
    return { ...game, world: { ...world, colony: { ...colony, stores: null } } };
  },
};
