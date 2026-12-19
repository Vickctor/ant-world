import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 50 (M5-02g): a squad keeps how many mg of each nutrient its ants took since its last
 * order. An older squad's count starts from nothing; its bites stay counted.
 */
export const V49_TO_V50: Migration = {
  from: 49,
  to: 50,
  migrate(raw) {
    const directives = isObject(raw) ? raw.directives : null;
    if (!isObject(raw) || !isObject(directives) || !Array.isArray(directives.squads)) return raw;
    const squads = directives.squads.map((squad: unknown) =>
      isObject(squad) ? { ...squad, carried: { sugarMg: 0, proteinMg: 0, waterMg: 0 } } : squad,
    );
    return { ...raw, directives: { ...directives, squads } };
  },
};
