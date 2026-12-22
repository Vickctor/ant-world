/**
 * What the 20 m forest shows where the ants are now (M7-02c3, ADR-0103), per square metre: the
 * 2 m forest's undergrowth, and grass in patches between the bare litter.
 */
export const FOREST_DETAIL = {
  perM2: { mushrooms: 10, ferns: 12, moss: 8, flowerClumps: 9, leaves: 60 },
  /** The share of the flower clumps that are wild strawberries (`FOREST.forest.species`). */
  strawberryShare: 0.3,
  /** Leaves at a big tree's foot, per mm of its radius, out to this many radii. */
  litter: { perTrunkMm: 2, radii: 4 },
  grass: {
    /** Grass grows where two waves over the ground (−1.5 … 1.5) rise above this. */
    from: 0.45,
    /** …at up to this share of the lawn's density. */
    share: 0.45,
    /** The most regions with grass at once; more ants than that spread thin anyway. */
    regions: 48,
    seed: 0x9ea55,
  },
  /** How long the undergrowth takes to come up or sink away (s). */
  growS: 1.4,
} as const;
