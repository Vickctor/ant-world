import type { Migration } from './Migration';

/**
 * Schema 4 (M1-05) adds the garden's time and food. A version 3 game's garden time is its
 * wall time, with no debug world accelerator, and it has no food yet: the game gives it an
 * empty garden that starts drawing from the slot it is in (ADR-0023).
 */
export const V3_TO_V4: Migration = {
  from: 3,
  to: 4,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const { time, world } = game;
    if (typeof time !== 'object' || time === null) return raw;
    if (typeof world !== 'object' || world === null) return raw;
    const wallMs = (time as Record<string, unknown>).wallMs;
    return {
      ...game,
      time: { ...time, worldMs: wallMs, worldScaleOverride: null },
      world: { ...world, food: null },
    };
  },
};
