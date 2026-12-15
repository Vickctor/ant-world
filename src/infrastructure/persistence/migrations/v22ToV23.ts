import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** `ants` with `size: 1` added to each that is an object. */
function usualSize(ants: unknown): unknown {
  if (!Array.isArray(ants)) return ants;
  return ants.map((ant) => (isObject(ant) ? { ...ant, size: 1 } : ant));
}

/**
 * Schema 23 (M2-08, ADR-0049): the upgrades and the workers' size. A version 22 colony has made
 * no upgrade, its larvae were fed as usual, and its ants are of the usual size.
 */
export const V22_TO_V23: Migration = {
  from: 22,
  to: 23,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world) || !isObject(world.colony)) return raw;
    const colony = {
      ...world.colony,
      ants: usualSize(world.colony.ants),
      projects: {
        building: null,
        progress: { larvaFeast: 0, queenCare: 0, strongRecruit: 0 },
        richness: 0,
      },
    };
    return { ...raw, world: { ...world, colony } };
  },
};
