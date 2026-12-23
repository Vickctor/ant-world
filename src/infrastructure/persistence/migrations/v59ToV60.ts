import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 60 (M7-07, ADR-0131): the forest's special areas. An older garden has found none, and no
 * ant was lost in one in the last absence.
 */
export const V59_TO_V60: Migration = {
  from: 59,
  to: 60,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = isObject(raw.world)
      ? { ...raw.world, wilds: isObject(raw.world.story) ? [] : null }
      : raw.world;
    return { ...raw, world, chronicle: withNoneLost(raw.chronicle) };
  },
};

function withNoneLost(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, wild: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}
