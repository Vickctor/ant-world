/**
 * The robin's visits (MV-01, ADR-0170). The bird is as big as a real one: 14 cm from beak to
 * tail (Erithacus rubecula), next to ants of 4 mm. It comes by day, all the year round. Times
 * are the garden's ms, distances mm; the pace of the visits is the game's own.
 */
export const BIRD_BALANCE = {
  /** Every slot of the garden's time brings one with this chance, if it is light. */
  slotMs: 6 * 60_000,
  chance: 0.75,
  /** It comes only while the sun is this high (degrees). */
  minSunDeg: 3,
  /** Where it lands and hops: on the clearing, not on the ants' doorstep. */
  ground: {
    /** It never stands nearer to the entrance than this. */
    entranceMm: 55,
    clearingMm: 215,
    /** Its feet keep this far from stones and plants. */
    clearanceMm: 20,
  },
  /**
   * How it goes about on a visit: how far from the entrance it lands and strays, how many places it
   * searches, the hops between two of them and the pecks at one; `sings`, and the chance that it
   * preens itself at a place (it does so at least once, if it does at all).
   */
  calm: {
    landsMm: [80, 230],
    strayMm: 280,
    places: [5, 7],
    hopsBetween: [1, 3],
    pecksAtPlace: [1, 3],
    preenChance: 0.15,
    sings: true,
  },
  /**
   * A hungry one hunts by the nest and has no time for the rest (MV-02, ADR-0171). Every
   * `everyMs` of the garden's time one of the slots is its own with `chance`: about one in a
   * summer's day. Before it lands it flies over the clearing for `omenMs`: the player's time to
   * act.
   */
  hungry: {
    everyMs: 6 * 60 * 60_000,
    chance: 0.4,
    omenMs: 40_000,
    habits: {
      landsMm: [56, 90],
      strayMm: 98,
      places: [7, 9],
      hopsBetween: [1, 2],
      pecksAtPlace: [2, 3],
      preenChance: 0,
      sings: false,
    },
    /** The ants it wants, before the mode's toll (the owner's choice: five to ten)… */
    appetite: [5, 10],
    /** …but never more than this share of the workers: a small colony loses fewer. */
    atMostShare: 0.025,
    /** …and none from one of fewer workers than this: each of them is missed for days. */
    minWorkers: 40,
    /** In time nobody watches a peck finds an ant with this chance, up to so many a visit. */
    away: { chance: 0.05, atMost: 1 },
    /** Where nobody dies, a frightened ant stays in the nest this long. */
    scaredMs: 30 * 60_000,
  },
  hopMm: [38, 62],
  /**
   * It pecks this far before its feet, up to this far to a side (radians); for something to eat
   * it reaches a little farther. The beak is down at `hit` of the peck's time, and takes at most
   * `biteMg` of a food.
   */
  peck: {
    reachMm: [36, 44],
    sideRad: 0.35,
    after: { reachMm: [30, 49], sideRad: 1.2 },
    hit: 0.2,
    biteMg: 2,
  },
  /**
   * What it lets fall as it flies up: a hungry one a piece of an insect, this share of a whole
   * one; a calm one now and then a few seeds.
   */
  drops: { insectShare: 0.4, seedsChance: 0.02, seedsShare: 1 },
  /** A feather is left by a hungry one, and by a calm one with this chance; it lies so long. */
  feather: { chance: 0.2, lastsMs: 45 * 60_000 },
  ms: {
    arrive: 3_600,
    /** The first look round after landing. */
    settle: 1_500,
    look: [700, 1_900],
    hop: 300,
    /** Between two hops. */
    pause: [90, 420],
    peck: 900,
    preen: [3_200, 4_600],
    sing: 2_600,
    leave: 2_000,
  },
} as const;
