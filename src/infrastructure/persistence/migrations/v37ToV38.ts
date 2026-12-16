import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 38 (MS-10, ADR-0071): guarding is an eighth kind of work, and the garden has guard
 * posts; a version 37 colony has no guards and no posts.
 */
export const V37_TO_V38: Migration = {
  from: 37,
  to: 38,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    const { workShares, crew } = raw.directives;
    return {
      ...raw,
      directives: {
        ...raw.directives,
        workShares: guardless(workShares),
        crew: guardless(crew),
        guard: { posts: [], called: [] },
      },
    };
  },
};

const guardless = (table: unknown) => (isObject(table) ? { ...table, guard: 0 } : table);
