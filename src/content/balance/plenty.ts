/**
 * Plenty of sugar (M8-25, ADR-0172): what the colony makes of the sugar it does not need. More
 * carbohydrate makes ants livelier and their colonies grow faster; the numbers are the game's
 * own estimates.
 */
export const PLENTY_BALANCE = {
  /**
   * The plenty is whole when the surplus („Többlet”, above `UPGRADE_BALANCE.keepBioDays`) lasts
   * this many biological days of the colony's use, and less in proportion below.
   */
  fullBioDays: 5,
  /** In a whole plenty the colony eats this share more sugar than its daily use. */
  eatsMore: 0.5,
  /** The queen lays up to this share more eggs. */
  laysMore: 0.2,
  /** The upgrade under way gets up to this share more of the workers' time. */
  buildsMore: 0.5,
  /** The player is told of it from this share of a whole plenty on. */
  toldFrom: 0.2,
} as const;
