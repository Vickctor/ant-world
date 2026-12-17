import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 39 (MS-07, ADR-0073): the nest entrance may be sealed, and young may drown in a
 * waterlogged chamber; a version 38 entrance is open, and nobody has drowned.
 */
export const V38_TO_V39: Migration = {
  from: 38,
  to: 39,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const seal = { phase: 'open', sinceMs: 0, fillFromMs: null };
    const directives = isObject(raw.directives) ? { ...raw.directives, seal } : raw.directives;
    return { ...raw, directives, world: drownless(raw.world) };
  },
};

function drownless(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.colony) || !isObject(world.colony.hardship)) {
    return world;
  }
  const hardship = { ...world.colony.hardship, drowned: 0 };
  return { ...world, colony: { ...world.colony, hardship } };
}
