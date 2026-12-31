import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 79 (MV-05, ADR-0176): the toad and the lizard may lie in wait too, and take ants. An older
 * garden has met neither, and lost no ant to them in its last absence.
 */
export const V78_TO_V79: Migration = {
  from: 78,
  to: 79,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.chronicle)) return raw;
    const { chronicle } = raw;
    if (!isObject(chronicle.lastAbsence) || !isObject(chronicle.lastAbsence.departed)) return raw;
    const { lastAbsence } = chronicle;
    const departed = { ...(lastAbsence.departed as object), toad: 0, lizard: 0 };
    return { ...raw, chronicle: { ...chronicle, lastAbsence: { ...lastAbsence, departed } } };
  },
};
