import type { Migration } from './Migration';

/**
 * Schema 10 (M1-12) adds the day: the player's setting whether the ants follow the time of
 * day, and the debug panel's hold of it. A version 9 game has none (`world.day` null): the game
 * gives its garden a day that the ants follow, with the real time of day (ADR-0030).
 */
export const V9_TO_V10: Migration = {
  from: 9,
  to: 10,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    return { ...game, world: { ...world, day: null } };
  },
};
