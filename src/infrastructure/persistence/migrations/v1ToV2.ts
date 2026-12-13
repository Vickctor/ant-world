import type { Migration } from './Migration';

/**
 * Schema 2 (M1-02) adds the colony to the world. A version 1 game had none: it gets `null`,
 * and the game starts it with the starting colony, as it does with a missing nest (ADR-0020).
 */
export const V1_TO_V2: Migration = {
  from: 1,
  to: 2,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    return { ...game, world: { ...world, colony: null } };
  },
};
