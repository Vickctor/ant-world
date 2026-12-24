import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 69 (M10-11): the colony's rules, and those that fired while away; an older game has none. */
export const V68_TO_V69: Migration = {
  from: 68,
  to: 69,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const { directives, chronicle } = raw;
    return {
      ...raw,
      ...(isObject(directives) && { directives: { ...directives, rules: [] } }),
      ...(isObject(chronicle) &&
        isObject(chronicle.lastAbsence) && {
          chronicle: { ...chronicle, lastAbsence: { ...chronicle.lastAbsence, rules: [] } },
        }),
    };
  },
};
