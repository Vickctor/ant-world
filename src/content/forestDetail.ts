/**
 * What the 20 m forest shows where the ants have been (M7-02c3, ADR-0103; M8-28, ADR-0180), per
 * square metre: the 2 m forest's undergrowth, and grass in patches between the bare litter.
 */
export const FOREST_DETAIL = {
  /** The most regions whose floor is drawn at once, the nearest to the place looked at. */
  floors: { most: 120, few: 48 },
  perM2: { mushrooms: 10, ferns: 12, moss: 8, flowerClumps: 9, leaves: 60 },
  /** The share of the flower clumps that are wild strawberries (`FOREST.forest.species`). */
  strawberryShare: 0.3,
  /** Leaves at a big tree's foot, per mm of its radius, out to this many radii. */
  litter: {
    perTrunkMm: 2,
    radii: 4,
    /** A model of the litter is this many leaves (M7-03a, assets-src/recipes/forest_litter.py). */
    leavesPerModel: 3,
    conesPerTrunkMm: 0.12,
    /** Under a sapling: its leaves, and how far they lie (mm). */
    perSapling: 30,
    saplingMm: 75,
    /** A stray leaf comes from the nearest big tree within this (mm), else from any. */
    crownMm: 1_500,
    /** Stray leaves in the 2 m forest, per square metre. */
    strayPerM2: 40,
  },
  /** Fallen branches (M7-03a): lying about per square metre, and round each big tree. */
  branches: { perM2: 2, perTree: 5 },
  /** This share of the logs still lies by the stump it broke from. */
  stumpShare: 0.45,
  /**
   * The big trees and logs of a chunk are drawn in full within `nearMm` of the camera, plainer
   * out to `midMm`, plainest beyond; a level is kept until `keep` times its distance.
   */
  wood: { nearMm: 2_400, midMm: 5_500, keep: 1.12 },
  /**
   * The same for the bushes and young trees (M7-03b): there are far more of them, so in full only
   * right by the camera.
   */
  plants: { nearMm: 1_000, midMm: 3_000, keep: 1.12 },
  /**
   * When a plant of the 2 m forest shows its fruit (M7-03b): while it ripens on the twig, so only
   * in seasons in which it also falls (`FOOD_BALANCE.fruit.seasons`); sloes hang on into winter.
   */
  fruitSeasons: {
    raspberry: ['summer'],
    blackberry: ['summer', 'autumn'],
    bilberry: ['summer'],
    hazel: ['autumn'],
    sloe: ['autumn', 'winter'],
    pine: [],
    oak: ['autumn'],
    apple: ['autumn'],
    pear: ['autumn'],
  },
  /** The light under the trees (M7-03a): a crown reaches this many trunk radii. */
  canopy: { crownRadii: 9, shade: 0.5 },
  grass: {
    /** Grass grows where two waves over the ground (−1.5 … 1.5) rise above this. */
    from: 0.45,
    /** …at up to this share of the lawn's density. */
    share: 0.45,
    /** The most regions with grass at once: the nearest ones. */
    regions: 48,
    seed: 0x9ea55,
  },
  /** How long the undergrowth takes to come up or sink away (s). */
  growS: 1.4,
} as const;
