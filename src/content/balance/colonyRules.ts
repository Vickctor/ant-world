/**
 * The colony's rules (M10-11, ADR-0141): when each condition holds, how long a rule waits before
 * it may switch again, and how many ants an action may move. All estimates.
 */
export const COLONY_RULES = {
  /** A food store lasting fewer biological days than this is low (a full one lasts 40). */
  lowBioDays: 10,
  larvaePerWorker: 0.5,
  dirtyBelow: 60,
  /** A rule stays switched at least this long (garden time, ms), so it does not flap. */
  holdMs: 2 * 60_000,
  /** The numbers of ants the player may ask for. */
  counts: [3, 5, 10, 20],
  /** Rules without the upgrade; each of its levels adds one. */
  baseSlots: 1,
} as const;
