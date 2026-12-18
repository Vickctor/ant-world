const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/**
 * What the colony's ants have seen of the garden (MS-04, ADR-0069; the fog of war, M5-02b,
 * ADR-0086). Distances in mm, times in garden ms; the distances are estimates, the garden ants
 * find things by smell and touch.
 */
export const SIGHT_BALANCE = {
  /** The map of the ground walked: squares of this size. */
  cellMm: 20,
  /** An ant sees the squares whose middle is this near it. */
  viewMm: 30,
  /**
   * Ground an ant walked this recently is in sight: everything on it shows. Then the faint fog
   * settles on it until `fadeMs` after the walk: the ground, its stones and plants still show,
   * but not what comes and goes (food, insects, aphids).
   */
  clearMs: 5 * MINUTE_MS,
  fadeMs: 6 * MINUTE_MS,
  /** Away, a square's time since the last ant passed counts from at most this long. */
  awayAgeMs: 8 * HOUR_MS,
  /** A new colony knows the ground this near its entrance. */
  startMm: 100,
  prey: {
    /** An ant outside this near a living insect notices it. */
    seeMm: 60,
    /** It shows this long after the last ant saw it, as long as the ground stays in sight. */
    keepMs: 5 * MINUTE_MS,
  },
} as const;
