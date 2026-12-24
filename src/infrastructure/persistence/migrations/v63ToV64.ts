import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** `list` with `change` on each of its objects; anything else as it is. */
const each = (list: unknown, change: (item: Raw) => Raw): unknown =>
  Array.isArray(list) ? list.map((item) => (isObject(item) ? change(item) : item)) : list;

/** Nobody has led a squad yet. */
const unled = (ant: Raw): Raw =>
  isObject(ant.life) ? { ...ant, life: { ...ant.life, led: 0 } } : ant;

/** Schema 64 (M10-04): squads may have a leader, and lives count the tasks led. */
export const V63_TO_V64: Migration = {
  from: 63,
  to: 64,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    let next = raw;
    const { world, directives } = raw;
    if (isObject(world) && isObject(world.colony)) {
      const { ants, departed } = world.colony;
      const colony = { ...world.colony, ants: each(ants, unled), departed: each(departed, unled) };
      next = { ...next, world: { ...world, colony } };
    }
    if (isObject(directives) && Array.isArray(directives.squads)) {
      const squads = each(directives.squads, (squad) => ({ ...squad, leader: null }));
      next = { ...next, directives: { ...directives, squads } };
    }
    return next;
  },
};
