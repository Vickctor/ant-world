import type { Migration } from './Migration';

/**
 * Schema 13 (M2-02b) saves the loop's time credited but not stepped yet, so a loaded game
 * steps when the saved one would have (ADR-0033). A version 12 save did not keep it: nothing
 * is pending, as before.
 */
export const V12_TO_V13: Migration = {
  from: 12,
  to: 13,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const time = game.time;
    if (typeof time !== 'object' || time === null) return raw;
    return { ...game, time: { ...time, pendingMs: 0 } };
  },
};
