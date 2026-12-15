import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 24 (M2-08b, ADR-0051): the new aphid colony upgrade. A version 23 colony has not begun
 * it, and its garden's second dandelion has no aphids (the aphid list stays as it was).
 */
export const V23_TO_V24: Migration = {
  from: 23,
  to: 24,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world) || !isObject(world.colony)) return raw;
    const projects = world.colony.projects;
    if (!isObject(projects) || !isObject(projects.progress)) return raw;
    const progress = { ...projects.progress, aphidColony: 0 };
    const colony = { ...world.colony, projects: { ...projects, progress } };
    return { ...raw, world: { ...world, colony } };
  },
};
