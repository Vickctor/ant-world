import { TIME_BALANCE } from './time';

/** Biological days in a real day at the normal tempo. */
const BIO_DAYS_A_REAL_DAY = TIME_BALANCE.phases.established.bioScale;

/**
 * Dying and what comes before it (M2-03, ADR-0035), in biological days. The numbers are the
 * normal mode's; a difficulty scales the patience and the rate (content/balance/difficulty.ts).
 * How long an ant lives is the species' (content/species).
 */
export const MORTALITY_BALANCE = {
  /**
   * Hunger: the sugar store is empty (protein feeds the young and the queen's eggs, not the
   * workers' own lives). The owner's choice: about a real day of patience, then about a quarter
   * of the workers a real day, the oldest first (foragers are the leanest: they carry the least
   * fat, estimate).
   */
  hunger: {
    graceBioDays: BIO_DAYS_A_REAL_DAY,
    deathShareADay: 0.25 / BIO_DAYS_A_REAL_DAY,
    /** A fed day heals this many hungry ones. */
    recovery: 2,
  },
  /**
   * Thirst: ants dry out faster than they starve (a worker holds about 0.6 mg of water and
   * loses a few per cent of it a day, ADR-0027; estimate: half the patience, twice the rate).
   */
  thirst: {
    graceBioDays: BIO_DAYS_A_REAL_DAY / 2,
    deathShareADay: 0.5 / BIO_DAYS_A_REAL_DAY,
    recovery: 4,
  },
  /** The clocks stop at this many times the patience, so a long famine heals in bounded time. */
  maxGraces: 2,
  /** The hungry or thirsty ants walk this much slower at the end of their patience. */
  slowdown: 0.4,
  /**
   * The hungry workers eat the young (ADR-0035): eggs first, then the smallest larvae; pupae are
   * left. After a while without food they eat this share of them a biological day while a food
   * store is empty, and at least `minADay`. A meal gives back part of what the young took in (estimate: an egg is about 0.1 mg
   * fresh, a grown larva about 1 mg, a third of it dry matter).
   */
  broodMeal: {
    /** They start on the young after this long without sugar or protein (six real hours). */
    afterBioDays: BIO_DAYS_A_REAL_DAY / 4,
    /** A day with food heals this many days of the protein clock. */
    recovery: 2,
    shareADay: 0.1,
    minADay: 1,
    eggMg: { sugar: 0.01, protein: 0.015 },
    /** A grown larva; a younger one gives its share by its progress. */
    larvaMg: { sugar: 0.1, protein: 0.15 },
  },
  /**
   * The queen: fed last, and with reserves of her own (a founding queen lives off them for
   * weeks). Past the colony's patience she weakens to nothing in `weakenBioDays`, and is her old
   * self `recoverBioDays` after food and water are back (estimate).
   */
  queen: {
    weakenBioDays: 3 * BIO_DAYS_A_REAL_DAY,
    recoverBioDays: BIO_DAYS_A_REAL_DAY,
    /** In a waterlogged chamber (M10-08) she goes from well to lost in this long (estimate). */
    floodBioDays: BIO_DAYS_A_REAL_DAY / 2,
  },
  /**
   * A successor (M10-08): a young one set aside, this much protein, and about a real day until
   * she lays (a simplification; the numbers are estimates).
   */
  succession: { proteinMg: 5, raiseBioDays: BIO_DAYS_A_REAL_DAY },
  /** Workers held through an absence past their time (MJ-01) go within two real days of it. */
  heldDays: 2 * BIO_DAYS_A_REAL_DAY,
  corpses: {
    /** Fresh mass (mg): what a body weighs on the cleanliness meter and on the midden. */
    massMg: { worker: 1.2, queen: 25 },
    /** A body in the garden is gone in this many biological days (other animals, the weather). */
    gardenBioDays: 3,
    /** The nest holds at most this many bodies; the oldest beyond it fall apart into waste. */
    maxInNest: 48,
  },
  /** The colony remembers this many ants the player knew. */
  rememberedAnts: 60,
  /** The debug panel wears the picked ant by this many days of work outside (`/?debug`). */
  debug: { ageDays: [200, 1_000] },
} as const;
