const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/**
 * The nest entrance sealed with soil (MS-07, ADR-0073). Lasius niger workers close the nest's
 * openings with soil in bad weather and before winter; the times are estimates for a single
 * small hole.
 */
export const ENTRANCE_BALANCE = {
  /** Those outside are waited for at most this long; then the hole is filled anyway. */
  waitMs: 10 * MS_PER_MINUTE,
  /** Filling the hole with soil, once everyone is in. */
  fillMs: 3 * MS_PER_MINUTE,
  /** Digging it open again. */
  openMs: 2 * MS_PER_MINUTE,
  /** Unless the player opens it, it is dug open this long after the last rain (or sealing). */
  autoOpenMs: MS_PER_HOUR,
  /**
   * Rain runs in at the open entrance (estimate): the soil along the entrance shaft and the
   * chambers whose middle lies no deeper than `reachVoxels` soak towards 1 at `perHour`. The
   * ground water drains on as before (`MOISTURE_BALANCE.nest`).
   */
  inflow: {
    perHour: 1.6,
    reachVoxels: 36,
    shaftRows: 2,
    /** A cloudburst's water (M5-03a, ADR-0127): only a chamber deeper than this stays dry. */
    burst: { perHour: 4, reachVoxels: 48 },
  },
  /**
   * A chamber this wet is waterlogged: its young do not grow, and half of them drown in
   * `halfLifeBioDays` (scaled by the mode's death rate; in kid mode none). Estimate.
   */
  soaked: { from: 0.74, halfLifeBioDays: 1.5 },
  /**
   * The self-closing entrance (MS-07b): the spider this near it is a danger (mm), as far as
   * it goes for an ant (SPIDER_BALANCE.sightMm). Rain is one when it falls or the next hour
   * brings it.
   */
  auto: { spiderNearMm: 70 },
} as const;
