import type { Migration } from './Migration';

/**
 * Schema 7 (M1-08) adds the player's directives: the split of the outside work and the marks
 * on the garden. A version 6 game has neither: it gets the even split and no marks when it
 * loads (ADR-0026).
 */
export const V6_TO_V7: Migration = {
  from: 6,
  to: 7,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    return { ...game, world: { ...world, marks: null }, directives: null };
  },
};
