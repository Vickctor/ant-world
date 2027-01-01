const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/**
 * Those that lie in wait for the ants (MV-04, ADR-0175). Times are the garden's, distances mm.
 *
 * The antlion: in 117 encounters with a Myrmeleon's pit 36.8% of the ants were caught, the rest
 * ran or jumped out (trap-jaw ants, Larabee & Suarez 2015); pits are 2–5 cm wide. The other
 * numbers are the game's own.
 */
export const ANTLION_BALANCE = {
  strike: {
    cause: 'antlion',
    reachMm: 12,
    seenMm: 45,
    catchShare: 0.37,
    mealMs: 90 * MS_PER_MINUTE,
    missMs: 6 * MS_PER_MINUTE,
    atMost: 5,
    atMostShare: 0.02,
    awayTryMs: 12 * MS_PER_HOUR,
    awayMost: 1,
  },
  minWorkers: 40,
  most: 2,
  firstMs: [10 * MS_PER_HOUR, 30 * MS_PER_HOUR],
  gapMs: [40 * MS_PER_HOUR, 90 * MS_PER_HOUR],
  againMs: 2 * MS_PER_HOUR,
  staysMs: 5 * 24 * MS_PER_HOUR,
  digMs: 3 * MS_PER_HOUR,
  along: [0.25, 0.75],
  asideMm: [8, 22],
  roundMm: [110, 330],
  clear: { entranceMm: 85, pitMm: 80 },
} as const;

/** The pit's own size (mm): how far its rim is from its middle, and how deep it is. */
export const ANTLION_PIT = { radiusMm: 17, depthMm: 12 } as const;

/** An ant that got away with a fright where nobody dies stays in for so long. */
export const AMBUSH_SCARED_MS = 45 * MS_PER_MINUTE;
