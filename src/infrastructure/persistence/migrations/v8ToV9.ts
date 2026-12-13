import type { Migration } from './Migration';

/**
 * Cleaning's share of a migrated game's outside work (percent). Fixed here, not taken from the
 * balance: a migration must turn an old save into the same thing whatever the balance says
 * later. It is the default share of a new game at M1-10.
 */
const MIGRATED_CLEAN_SHARE = 20;
const SHARE_TOTAL = 100;

/**
 * Schema 9 (M1-10) adds the colony's waste, the waste an ant carries, the cleaning trips and
 * cleaning's share of the outside work. A version 8 game starts clean: no waste in the nest or
 * on the midden, none in its ants' loads, no cleaning trips yet. Its split of the work gives
 * cleaning `MIGRATED_CLEAN_SHARE` percent, and the rest to foraging and tending in their old
 * proportion (ADR-0028).
 */
export const V8_TO_V9: Migration = {
  from: 8,
  to: 9,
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
        colony: withWaste(w.colony),
        labor: withCleaning(w.labor),
      },
      directives: withCleanShare(game.directives),
    };
  },
};

function withWaste(colony: unknown): unknown {
  if (typeof colony !== 'object' || colony === null) return colony;
  return { ...colony, waste: null };
}

function withCleaning(labor: unknown): unknown {
  if (typeof labor !== 'object' || labor === null) return labor;
  const l = labor as Record<string, unknown>;
  const trips = l.trips;
  return {
    ...l,
    trips:
      typeof trips === 'object' && trips !== null
        ? { ...trips, cleanNest: { meanMs: 0, count: 0 } }
        : trips,
    ants: Array.isArray(l.ants)
      ? l.ants.map((ant: unknown) => {
          if (typeof ant !== 'object' || ant === null) return ant;
          const a = ant as Record<string, unknown>;
          const load = a.load;
          if (typeof load !== 'object' || load === null) return ant;
          return { ...a, load: { ...load, wasteMg: 0 } };
        })
      : l.ants,
  };
}

/** forage f, tend t → clean c, forage ⌊f·(100−c)/100⌋, tend the rest. */
function withCleanShare(directives: unknown): unknown {
  if (typeof directives !== 'object' || directives === null) return directives;
  const d = directives as Record<string, unknown>;
  const shares = d.workShares;
  if (typeof shares !== 'object' || shares === null) return directives;
  const { forage, tend } = shares as Record<string, unknown>;
  if (typeof forage !== 'number' || typeof tend !== 'number') return directives;
  const clean = MIGRATED_CLEAN_SHARE;
  const rest = SHARE_TOTAL - clean;
  const total = forage + tend;
  const f = total > 0 ? Math.floor((forage * rest) / total) : rest;
  return { ...d, workShares: { forage: f, tend: rest - f, clean } };
}
