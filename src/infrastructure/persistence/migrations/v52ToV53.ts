import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 53 (M5-05a, ADR-0106): the colony keeps the forest's rare materials in a treasury, and
 * the tree has the treasury upgrade. An older save's colony has no materials and no such level.
 */
export const V52_TO_V53: Migration = {
  from: 52,
  to: 53,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const old = raw.world.colony;
    const colony: Raw = { ...old, treasury: { resin: 0, needles: 0, violetSeed: 0 } };
    if (isObject(old.projects)) colony.projects = withTreasury(old.projects);
    return { ...raw, world: { ...raw.world, colony } };
  },
};

function withTreasury(projects: Raw): Raw {
  const levels = isObject(projects.levels) ? { ...projects.levels, treasury: 0 } : projects.levels;
  const progress = isObject(projects.progress)
    ? { ...projects.progress, treasury: 0 }
    : projects.progress;
  return { ...projects, levels, progress };
}
