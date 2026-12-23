import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 62 (M10-02): the winter's directives. An older colony eats its fill, has picked no
 * winter chamber, and its entrance was not closed for the winter.
 */
export const V61_TO_V62: Migration = {
  from: 61,
  to: 62,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world =
      isObject(raw.world) && isObject(raw.world.colony)
        ? { ...raw.world, colony: { ...raw.world.colony, ration: 'full', winterChoice: null } }
        : raw.world;
    const { directives } = raw;
    if (!isObject(directives) || !isObject(directives.seal)) return { ...raw, world };
    const seal = { ...directives.seal, forWinter: false };
    return { ...raw, world, directives: { ...directives, seal } };
  },
};
