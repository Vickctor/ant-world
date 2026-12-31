import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 78 (MV-04, ADR-0175): those that lie in wait for the ants, and the grown ladybirds. An
 * older garden has met none yet, and lost no ant to an antlion in its last absence.
 */
export const V77_TO_V78: Migration = {
  from: 77,
  to: 78,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const garden = isObject(raw.world) && isObject(raw.world.story);
    const ambushes = garden ? { nextId: 1, seenTo: null, nextAt: {}, list: [] } : null;
    const ladybirds = garden ? { slot: null, nextId: 1, guest: null } : null;
    const world = isObject(raw.world) ? { ...raw.world, ambushes, ladybirds } : raw.world;
    return { ...raw, world, chronicle: withNoneLost(raw.chronicle) };
  },
};

function withNoneLost(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, antlion: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}
