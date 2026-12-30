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
    entranceMm: [80, 230],
    clearingMm: 215,
    /** Its feet keep this far from stones and plants. */
    clearanceMm: 20,
  },
  /** How many places it searches in a visit, and how many hops lie between two of them. */
  places: [5, 7],
  hopsBetween: [1, 3],
  hopMm: [38, 62],
  pecksAtPlace: [1, 3],
  /** Its beak reaches this far before its feet, up to this far to a side (radians). */
  peck: { reachMm: [36, 44], sideRad: 0.35 },
  /** The chance that it preens itself at a place; it does so at least once a visit. */
  preenChance: 0.15,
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
