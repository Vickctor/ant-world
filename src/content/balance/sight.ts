const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/**
 * What the colony's ants have seen of the garden (MS-04, ADR-0069). Distances in mm, times in
 * garden ms; the distances are estimates, the garden ants find things by smell and touch.
 */
export const SIGHT_BALANCE = {
  /** The map of the ground walked: squares of this size. */
  cellMm: 20,
  /** An ant sees the squares whose middle is this near it. */
  viewMm: 30,
  /** Ground walked this recently is clear, then it fades until it is as if never walked. */
  clearMs: 2 * HOUR_MS,
  fadeMs: 8 * HOUR_MS,
  /** A new colony knows the ground this near its entrance. */
  startMm: 100,
  prey: {
    /** An ant outside this near a living insect notices it. */
    seeMm: 60,
    /** It stays known this long after the last ant saw it. */
    keepMs: 30 * MINUTE_MS,
  },
} as const;
