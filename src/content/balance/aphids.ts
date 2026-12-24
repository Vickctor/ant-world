/**
 * The aphids on the garden's plants (M1-07, ADR-0025): how they grow and how much honeydew
 * they give. Counts, milligrams of fresh honeydew; the honeydew's sugar is the honeydew
 * drop's (content/balance/food.ts). Sources in ADR-0025 "Források".
 */
export const APHID_BALANCE = {
  /**
   * Intrinsic rate of increase per day: 0.36 (rm 0.359 of Aphis, Frazer 1972; 5 aphids
   * became 132–147 in a week in Oliver et al. 2012, which is faster). In the garden's time.
   */
  growthPerDay: 0.36,
  /** How many aphids one dandelion stalk holds (estimate). */
  capacity: 60,
  /** The colony a new garden's plant has, so the ants find something from the first day. */
  start: 12,
  /**
   * How many of the garden's plants have aphids when it begins (M2-08b, ADR-0051): the second
   * dandelion waits empty until the ants settle aphids on it.
   */
  plantsWithAphids: 1,
  /**
   * Each plant's colony is of its own aphid species, giving this many times the honeydew below
   * (M10-05, ADR-0136; the game's own factors): the black bean aphid on the first, the cotton
   * aphid on the second, one rich in melezitose, which Lasius niger likes best (Völkl et al.
   * 1999; Fischer et al. 2001), on the third.
   */
  honeydewBySpecies: [1, 1.15, 1.35],
  /** Fresh honeydew per aphid and hour, untended: 55–150 µg (Fischer et al. 2005). */
  honeydewMgPerHour: 0.1,
  /** Ant-tended aphids give about twice as much (Banks & Nixon 1958). */
  tendedFactor: 2,
  /** Honeydew waiting on the stalk for the ants, about two crops; the rest drips off. */
  poolMaxMg: 2,
  /** Tending ants per aphid: 0.09–0.19 at Lasius niger's aphid colonies. */
  antsPerAphid: 0.15,
  /**
   * The share of the aphids an hour of rain washes off their stalk (M3-02b, ADR-0057,
   * estimate): a shower of two hours, as the garden's are, takes about 28% of them. Rain
   * knocked 57% of the aphids off wheat shoots and 25% off the ears (von Berg et al. 2008).
   */
  rainWashPerHour: 0.15,
  /**
   * The aphids are brought up to whole slots of garden time, like the garden's food: the
   * same garden whatever moment within a slot a step falls on.
   */
  slotMs: 60_000,
  /**
   * The aphids' winter (M4-02b, ADR-0081), by the hour's air (°C), live and away alike:
   * - they grow from `growthFromC`, at their full rate from `growthFullC` (Aphis: development
   *   from about 4–6 °C; estimate), and feed as much less;
   * - from the summer solstice to the end of February (`layFromDay` … `layUntilDay`), an hour
   *   colder than `layBelowC` kills `layPerDay` of them a day, each leaving `eggsPerAphid`
   *   winter eggs (the autumn's egg-laying females; estimate); below `lastBelow` aphids only
   *   the eggs are left;
   * - from March to the solstice, the eggs hatch in the first hour warmer than `hatchAboveC`,
   *   and the cold only stops the aphids' growth:
   *   `hatchShare` of them live through the winter (aphid eggs: about half; estimate), at
   *   least `leastHatched`, so a plant that had aphids has them again;
   * - in the autumn and winter the tenders carry the eggs into the nest, and from the spring on
   *   back to the plant (M10-01): of those `nestHatchShare` live (tended, sheltered; estimate).
   */
  winter: {
    growthFromC: 5,
    growthFullC: 12,
    layBelowC: 10,
    layPerDay: 1,
    eggsPerAphid: 0.5,
    layFromDay: 172,
    layUntilDay: 59,
    lastBelow: 0.5,
    hatchAboveC: 12,
    hatchShare: 0.5,
    leastHatched: 2,
    nestHatchShare: 0.75,
  },
  /**
   * The tenders take some of their aphids home as protein (M5-02h, ADR-0102), when the player
   * lets them and the protein meter is in trouble: Lasius niger preys on the aphids it tends
   * (Pontin 1958; Offenberg 2001, who saw it most when the ants had other sugar). Only the
   * surplus above `eatAbove` aphids on a plant, one aphid a trip; an aphid of a mixed colony
   * weighs about 0.2 mg (estimate), a fifth of it protein as the garden's insects:
   * `proteinMg`, the rest left as waste.
   */
  prey: {
    eatAbove: 40,
    /** With sugar in plenty they take more of them (Offenberg 2001; the game's number). */
    eatAboveSweet: 30,
    freshMg: 0.2,
    proteinMg: 0.04,
  },
} as const;
