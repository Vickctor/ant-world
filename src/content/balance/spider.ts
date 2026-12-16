/**
 * The wandering wolf spider (MS-11, ADR-0067): when it comes, how many ants it takes, and how
 * long it leaves the colony alone once beaten. Times are the garden's, distances mm. The owner
 * chose the daily visit, the one to three ants and that a big squad drives it off; the rest are
 * the game's own numbers.
 */
export const SPIDER_BALANCE = {
  /** It comes once a day, at a drawn minute between these two of the garden's clock. */
  arriveMin: [8 * 60, 21 * 60],
  /** It looks round this long before it begins to hunt: the player's time to act. */
  settleMs: 5 * 60_000,
  /** It eats a caught ant on the spot… */
  mealMs: 5 * 60_000,
  /** …and is hungry again this long after the catch. */
  hungryAgainMs: 10 * 60_000,
  /** The ants it wants on one visit, before the mode's toll (`huntToll`)… */
  appetite: [1, 3],
  /** …but never more than this share of the workers: a small colony loses fewer. */
  atMostShare: 0.04,
  /** On a visit nobody watches it takes at most this many (before the toll). */
  awayAppetite: 1,
  /** From how far it goes for an ant. */
  sightMm: 70,
  /** It has the ant from this close. */
  strikeMm: 5,
  /** An ant with more than `ants` others within `radiusMm` is not alone: it leaves her be. */
  company: { radiusMm: 14, ants: 2 },
  /** Where nobody dies, a frightened ant stays in the nest this long. */
  scaredMs: 30 * 60_000,
  /** Days without a spider after one was driven off, or killed. */
  peaceDays: { drivenOff: 2, killed: 4 },
} as const;
