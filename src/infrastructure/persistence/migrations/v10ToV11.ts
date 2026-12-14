import type { Migration } from './Migration';

/**
 * Schema 11 (M2-01) adds the colony's young: the brood's cohorts and the queen's laying
 * credit. A version 10 colony has none (`world.colony.brood` null): it starts without brood,
 * and the queen begins to lay (ADR-0031).
 */
export const V10_TO_V11: Migration = {
  from: 10,
  to: 11,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const colony = (world as Record<string, unknown>).colony;
    if (typeof colony !== 'object' || colony === null) return raw;
    return { ...game, world: { ...world, colony: { ...colony, brood: null } } };
  },
};
