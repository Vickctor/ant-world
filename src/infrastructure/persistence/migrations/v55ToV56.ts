import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 56 (M8-01b, ADR-0110): the colony can raise soldiers. An older save's has none, neither
 * grown nor among the young, asks for workers only, and has not made the upgrade.
 */
export const V55_TO_V56: Migration = {
  from: 55,
  to: 56,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const old = raw.world.colony;
    const colony: Raw = { ...old, ants: noSoldiers(old.ants) };
    if (isObject(old.rearing)) {
      colony.rearing = { ...old.rearing, soldiers: 'workers', soldierCredit: 0 };
    }
    if (isObject(old.brood)) {
      colony.brood = { ...old.brood, cohorts: noSoldiers(old.brood.cohorts) };
    }
    if (isObject(old.projects)) colony.projects = withRearing(old.projects);
    return { ...raw, world: { ...raw.world, colony } };
  },
};

function noSoldiers(list: unknown): unknown {
  if (!Array.isArray(list)) return list;
  return list.map((one) => (isObject(one) ? { ...one, soldier: false } : one));
}

function withRearing(projects: Raw): Raw {
  const add = (of: unknown) => (isObject(of) ? { ...of, soldierRearing: 0 } : of);
  return { ...projects, levels: add(projects.levels), progress: add(projects.progress) };
}
