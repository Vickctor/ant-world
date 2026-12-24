/**
 * The foraging grounds (MJ-01, ADR-0143): the 20 m forest in areas of a metre, the nest in the
 * middle of the middle one. What the ants carry off an area makes it poorer for some days, so
 * a colony left alone lives on less and less, and the player sends the gatherers on to a
 * richer one. Lasius niger's foragers are faithful to a place they had luck at, and the
 * colony's trails move on as it runs out. The numbers are the game's own, set by measurement
 * (ADR-0143).
 */
export const GROUNDS_BALANCE = {
  areaMm: 1_000,
  /** Areas along a side: odd, so the nest's is the middle one. */
  side: 19,
  /** How rich an area is when nobody has gathered there, from … to (its own luck); home is 1. */
  fertility: [0.6, 1.4],
  /** What exhausts an area of fertility 1 (mg); sugar and protein each count towards it. */
  capacityMg: { sugar: 400, protein: 40 },
  /** An area left alone is half recovered after this many days of the garden's time. */
  recoverHalfDays: 4,
  /** The chosen area's own food: a share of the clearing's chance a slot, at fertility 1. */
  chosenChance: 2,
  /**
   * A big colony works its chosen area better (M8-05, ADR-0149): every growth level above
   * `aboveLevel` brings so much more in each piece there, and exhausts the area as much less;
   * and as many slots more bring a fruit in season, for the sugar a big colony burns.
   */
  bigColony: { aboveLevel: 4, more: 0.75, fruitChance: 0.05 },
  /** Spots tried for it before the slot brings nothing. */
  tries: 12,
} as const;

/** How the player reads an area's richness (MJ-01): rich from here, poor below there. */
export const GROUNDS_LOOK = { richFrom: 0.95, poorBelow: 0.35 } as const;
