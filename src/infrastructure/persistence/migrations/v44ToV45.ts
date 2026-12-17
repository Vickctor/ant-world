import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 45 (M4-02, ADR-0080): the cold. Every ant's life story counts the time the cold spared
 * it from ageing, and the colony's hardship the fraction of an egg or pupa dead of the cold;
 * before the winter came, none.
 */
export const V44_TO_V45: Migration = {
  from: 44,
  to: 45,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const colony = raw.world.colony;
    const ants = Array.isArray(colony.ants) ? colony.ants.map(withChill) : colony.ants;
    const departed = Array.isArray(colony.departed)
      ? colony.departed.map(withChill)
      : colony.departed;
    const hardship = isObject(colony.hardship)
      ? { ...colony.hardship, chilled: 0 }
      : colony.hardship;
    return {
      ...raw,
      world: { ...raw.world, colony: { ...colony, ants, departed, hardship } },
    };
  },
};

function withChill(ant: unknown): unknown {
  if (!isObject(ant) || !isObject(ant.life)) return ant;
  return { ...ant, life: { ...ant.life, chillMs: 0 } };
}
