const MS_PER_MINUTE = 60_000;

/**
 * The grown ladybird among the aphids (MV-04, ADR-0175). Times are the garden's. A seven-spot
 * eats 50–100 aphids a day in the laboratory: about one in every ten minutes of daylight; here it
 * is a little quicker, for its visits are short. Black garden ants keep it from the aphids they tend
 * (Bucher & Masson, Ecological Entomology).
 */
export const LADYBIRD_BALANCE = {
  /** Every slot may bring one, by day only, in fair weather and not in winter. */
  slotMs: 20 * MS_PER_MINUTE,
  chance: 0.015,
  dayMin: [8 * 60, 18 * 60],
  /** It comes to known aphids, where there are this many at least. */
  fewest: 24,
  staysMs: 80 * MS_PER_MINUTE,
  /** It settles, then eats one in every so many. */
  settleMs: 3 * MS_PER_MINUTE,
  biteMs: 6 * MS_PER_MINUTE,
  /** So many aphids it always leaves. */
  leaves: 8,
  /** So many guards or a squad's ants this near the plant's foot (mm) drive it off. */
  driven: { strength: 3, nearMm: 90 },
} as const;
