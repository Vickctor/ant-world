import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 57 (M5-03a, ADR-0127): the storyteller and the cloudburst. An older garden has seen
 * none: its first great event comes two or three garden days after the game goes on, and no ant
 * drowned in the last absence.
 */
export const V56_TO_V57: Migration = {
  from: 56,
  to: 57,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = isObject(raw.world) ? withoutStorm(raw.world) : raw.world;
    return { ...raw, world, chronicle: withoutDrowned(raw.chronicle) };
  },
};

function withoutStorm(world: Raw): Raw {
  const weather = isObject(world.weather) ? { ...world.weather, storm: null } : world.weather;
  return { ...world, weather, story: null };
}

function withoutDrowned(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, flood: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}
