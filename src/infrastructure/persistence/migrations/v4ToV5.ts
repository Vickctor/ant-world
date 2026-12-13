import type { Migration } from './Migration';

/**
 * Schema 5 (M1-06) adds the colony's work and lets the ants eat into the garden's food. A
 * version 4 game's food is untouched (nothing taken yet), and it has no work saved: its ants
 * start resting in the chambers and choose their work afresh (ADR-0024).
 */
export const V4_TO_V5: Migration = {
  from: 4,
  to: 5,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const food = (world as Record<string, unknown>).food;
    const garden = typeof food === 'object' && food !== null ? (food as object) : null;
    const items = garden ? (garden as Record<string, unknown>).items : null;
    return {
      ...game,
      world: {
        ...world,
        food: Array.isArray(items)
          ? {
              ...garden,
              items: items.map((item: unknown) =>
                typeof item === 'object' && item !== null ? { ...item, takenMg: 0 } : item,
              ),
            }
          : food,
        labor: null,
      },
    };
  },
};
