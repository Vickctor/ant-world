/**
 * The colony's chronicle (M2-07c, ADR-0040, ADR-0043). The owner chose the kinds of lines and
 * the five a day (2026-12-15); the thresholds are proposals, to be tuned by playing.
 */
export const CHRONICLE_BALANCE = {
  /** At most this many lines a garden day; the rest are counted as hidden. */
  perDay: 5,
  /**
   * A famine is told once the colony has gone without food (or water) for this many biological
   * days (MORTALITY_BALANCE's patience is counted the same way), and its end once the lack is
   * fully recovered.
   */
  famineBeginDays: 0.5,
  /**
   * New peaks of workers worth a line. The stamps already mark 25, 50, 100 and 200, so these
   * fall between them.
   */
  peakMarks: [10, 40, 75, 150, 250, 300, 500, 750, 1_000],
  /** Carrying one of these home whole is a feast; the forest's big fruit since M5-02f. */
  feastFoods: ['wildApple', 'wildPear', 'biscuit', 'apple'],
  /** A loss this big has a line, with why it happened (M5-03b): ants in a hunt, aphids eaten. */
  losses: { hunt: 3, aphids: 6 },
  /**
   * The queen (M2-07d, ADR-0044): a line when her laying falls below these shares of her prime
   * from age (percent), when her condition falls below `weakBelow` and when it is whole again.
   */
  queen: { ageMarks: [90, 70, 50], weakBelow: 0.8 },
} as const;
