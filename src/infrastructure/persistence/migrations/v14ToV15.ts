import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 15 (M2-06, ADR-0038): the game keeps the summary of the latest absence, and the
 * colony its record (the most workers it had, how many hatched). A version 14 game has no
 * summary yet; its record starts with the workers it has, and none hatched.
 */
export const V14_TO_V15: Migration = {
  from: 14,
  to: 15,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const game = { ...raw, chronicle: { lastAbsence: null } };
    const world = raw.world;
    if (!isObject(world) || !isObject(world.colony)) return game;
    const colony = world.colony;
    const ants = Array.isArray(colony.ants) ? colony.ants : [];
    const workers = ants.filter((ant) => isObject(ant) && ant.caste === 'worker').length;
    return {
      ...game,
      world: { ...world, colony: { ...colony, record: { peakWorkers: workers, hatched: 0 } } },
    };
  },
};
