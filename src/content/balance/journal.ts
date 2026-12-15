/**
 * The colony's journal (M2-06, ADR-0038): when an absence is worth a summary. Shorter gaps than
 * the live replay's (AWAY_BALANCE.steps.replayMaxMs) never get one: their news comes live.
 */
export const JOURNAL_BALANCE = {
  /** An absence at least this long gets a summary (the owner's choice, 2026-12-15)… */
  summaryAfterMs: 15 * 60_000,
  /**
   * …and a shorter one too when something important happened: an ant the player knew died or
   * left, the colony died out, or the queen died or grew weaker by at least this much of her
   * condition (0 … 1; a hungry queen loses about a third a day, MORTALITY_BALANCE.queen).
   */
  queenWeakenedBy: 0.1,
  /** The player's favourites (M2-07d, ADR-0040): at most this many living ants at a time. */
  favourites: 5,
} as const;
