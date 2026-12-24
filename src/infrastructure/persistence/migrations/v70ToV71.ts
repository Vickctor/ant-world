import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 71 (MJ-02, ADR-0144): the colony grows up level by level. An older one has reached none,
 * but keeps the size it has, its young with it: the levels only hold back what is above.
 */
export const V70_TO_V71: Migration = {
  from: 70,
  to: 71,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const { colony } = raw.world;
    const growth = { level: 0, settled: antsOf(colony) + youngOf(colony.brood) };
    return { ...raw, world: { ...raw.world, colony: { ...colony, growth } } };
  },
};

const antsOf = ({ ants }: Raw) => (Array.isArray(ants) ? ants.length : 0);

function youngOf(brood: unknown): number {
  if (!isObject(brood) || !Array.isArray(brood.cohorts)) return 0;
  let n = 0;
  for (const cohort of brood.cohorts) {
    if (isObject(cohort) && typeof cohort.count === 'number') n += cohort.count;
  }
  return n;
}
