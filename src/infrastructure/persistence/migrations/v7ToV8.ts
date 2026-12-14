import type { Migration } from './Migration';

/**
 * Schema 8 (M1-09) adds the weather, the soil's moisture and the colony's water. A version 7
 * game gets no weather and no moisture (they start afresh when it loads), no water in its
 * food or in its ants' crops, and its stores' water is left open: the game gives it the
 * starting reserve (ADR-0027).
 */
export const V7_TO_V8: Migration = {
  from: 7,
  to: 8,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const w = world as Record<string, unknown>;
    return {
      ...game,
      world: {
        ...w,
        colony: withWater(w.colony),
        food: withItemWater(w.food),
        labor: withLoadWater(w.labor),
        weather: null,
        moisture: null,
      },
    };
  },
};

function withWater(colony: unknown): unknown {
  if (typeof colony !== 'object' || colony === null) return colony;
  const c = colony as Record<string, unknown>;
  const stores = c.stores;
  if (typeof stores !== 'object' || stores === null) return colony;
  return { ...c, stores: { ...stores, water: null } };
}

function withItemWater(food: unknown): unknown {
  if (typeof food !== 'object' || food === null) return food;
  const f = food as Record<string, unknown>;
  if (!Array.isArray(f.items)) return food;
  return {
    ...f,
    items: f.items.map((item: unknown) =>
      typeof item === 'object' && item !== null ? { ...item, waterMg: 0 } : item,
    ),
  };
}

function withLoadWater(labor: unknown): unknown {
  if (typeof labor !== 'object' || labor === null) return labor;
  const l = labor as Record<string, unknown>;
  if (!Array.isArray(l.ants)) return labor;
  return {
    ...l,
    ants: l.ants.map((ant: unknown) => {
      if (typeof ant !== 'object' || ant === null) return ant;
      const a = ant as Record<string, unknown>;
      const load = a.load;
      if (typeof load !== 'object' || load === null) return ant;
      return { ...a, load: { ...load, waterMg: 0 } };
    }),
  };
}
