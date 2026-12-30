import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 77 (MV-02, ADR-0171): how far the birds' visits have been lived through. An older game
 * goes on with them from where it is, and no ant was lost to a bird in its last absence.
 */
export const V76_TO_V77: Migration = {
  from: 76,
  to: 77,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const unseen = { seenTo: null, visit: null, caught: 0 };
    const world = isObject(raw.world)
      ? { ...raw.world, birds: isObject(raw.world.story) ? unseen : null }
      : raw.world;
    return { ...raw, world, chronicle: withNoneLost(raw.chronicle) };
  },
};

function withNoneLost(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, bird: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}
