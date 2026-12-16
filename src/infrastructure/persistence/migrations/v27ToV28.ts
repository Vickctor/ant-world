import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 28 (M3-02b, ADR-0057): the aphid barn and the sun chamber upgrades. A version 27 colony
 * has begun neither.
 */
export const V27_TO_V28: Migration = {
  from: 27,
  to: 28,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world) || !isObject(world.colony)) return raw;
    const projects = world.colony.projects;
    if (!isObject(projects) || !isObject(projects.progress)) return raw;
    const progress = { ...projects.progress, aphidBarn: 0, sunChamber: 0 };
    const colony = { ...world.colony, projects: { ...projects, progress } };
    return { ...raw, world: { ...world, colony } };
  },
};
