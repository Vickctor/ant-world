import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 41 (M3-03, ADR-0076): digging goes on while the player is away. Every ant's life story
 * counts the pellets of soil it carried out, from none; the latest absence's summary names the
 * places dug and the soil, of which a version 40 absence had none.
 */
export const V40_TO_V41: Migration = {
  from: 40,
  to: 41,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    return { ...raw, world: withPellets(raw.world), chronicle: withDigging(raw.chronicle) };
  },
};

function withPellets(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.colony)) return world;
  const colony = world.colony;
  const ants = Array.isArray(colony.ants) ? colony.ants.map(withLife) : colony.ants;
  const departed = Array.isArray(colony.departed) ? colony.departed.map(withLife) : colony.departed;
  return { ...world, colony: { ...colony, ants, departed } };
}

function withLife(ant: unknown): unknown {
  if (!isObject(ant) || !isObject(ant.life)) return ant;
  return { ...ant, life: { ...ant.life, pellets: 0 } };
}

function withDigging(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  return { ...chronicle, lastAbsence: { ...chronicle.lastAbsence, dug: [], soilMm3: 0 } };
}
