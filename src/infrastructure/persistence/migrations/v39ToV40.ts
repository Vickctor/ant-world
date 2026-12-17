import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

const SEAL_FLAGS = { byColony: false, autoOff: false, heldOff: false, rainSealed: false };

/**
 * Schema 40 (MS-07b): the rescue of the young and the self-closing entrance. A version 39
 * colony rescues none, its entrance was closed by the player if at all, and it has not begun
 * the upgrade.
 */
export const V39_TO_V40: Migration = {
  from: 39,
  to: 40,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const directives = isObject(raw.directives) ? withRescue(raw.directives) : raw.directives;
    return { ...raw, directives, world: withUpgrade(raw.world) };
  },
};

function withRescue(directives: Raw): Raw {
  const seal = isObject(directives.seal) ? { ...directives.seal, ...SEAL_FLAGS } : directives.seal;
  return { ...directives, seal, rescue: null };
}

function withUpgrade(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.colony)) return world;
  const projects = world.colony.projects;
  if (!isObject(projects) || !isObject(projects.progress)) return world;
  const progress = { ...projects.progress, autoSeal: 0 };
  return { ...world, colony: { ...world.colony, projects: { ...projects, progress } } };
}
