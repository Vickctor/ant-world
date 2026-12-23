/**
 * The web spider (M7-06, ADR-0130): a small cobweb spider (Cryptachaea riparia) spins among the
 * grass on the ants' way; its sticky threads are fixed to the ground and catch crawling insects,
 * mostly ants. Times are the garden's, distances mm. The numbers are the game's own.
 */
export const WEB_BALANCE = {
  /** The first web comes so many days after a colony is big enough for one. */
  firstDays: [1, 3],
  /** Days without a web after one was torn down, or its spider moved on. */
  gapDays: { torn: 5, left: 3 },
  /** It is spun by day, when a player is likely about: at a drawn minute of the garden's clock. */
  spinMin: [8 * 60, 19 * 60],
  minWorkers: 30,
  radiusMm: 18,
  /** Where along the way it stands, as shares of the way's length. */
  along: [0.4, 0.7],
  /** It keeps this far from the entrance and from the aphids' plant: a mark can cover it. */
  clear: { entranceMm: 75, goalMm: 45 },
  stayMs: 3 * 24 * 3_600_000,
  /** The player's time to act before the first catch. */
  settleMs: 10 * 60_000,
  mealMs: 25 * 60_000,
  /** In an absence it catches one this often, and this many at most in all. */
  awayMealMs: 8 * 3_600_000,
  awayMost: 2,
  /** The most ants one web takes, and never more than this share of the workers. */
  atMost: 6,
  atMostShare: 0.06,
  /** The ants stick to the threads within this share of its radius. */
  stickShare: 0.7,
  /** This many ants together (a soldier counts for two) tear it down in this time. */
  tear: { strength: 8, ms: 8 * 60_000, nearMm: 40 },
} as const;
