/**
 * The 20 × 20 m forest round the 2 × 2 m one (M7-02c, ADR-0090, ADR-0095): as dense as the
 * 2 m forest, with big trees added, on gently rolling ground. The same for every game: its
 * things come from `layoutSeed`. The numbers are the M7-02b measurement's.
 */
export const BIG_FOREST = {
  sizeMm: 20_000,
  /** The 2 m forest's side (`FOREST.sizeMm`). */
  innerMm: 2_000,
  regionMm: 500,
  coarseCellMm: 100,
  layoutSeed: 0x20f0e5,
  perM2: { trees: 0.12, saplings: 3, logs: 1.2, bushes: 4, stones: 4 },
  /** A mixed wood: pines and oaks the most, beeches and birches among them (M7-03a). */
  treeSpecies: { pine: 3.5, oak: 2.5, beech: 2, birch: 2 },
  /** Its bushes and young trees, mixed as in the 2 m forest (`FOREST.forest.species`, M7-03b). */
  understorey: {
    bushes: { raspberry: 3, blackberry: 3, bilberry: 2, hazel: 1.5, sloe: 1.5 },
    saplings: { pine: 4, oak: 2, apple: 1.5, pear: 1.5 },
  },
  /**
   * The rolling ground: a few cm of low hills and hollows, wavelengths of 1.5–6 m, rising
   * from the 2 m forest's flat edge over `rampMm`.
   */
  relief: {
    rampMm: 600,
    waves: [
      { amplitudeMm: 28, wavelengthMm: 6_100, angle: 0.4, phase: 0.9 },
      { amplitudeMm: 18, wavelengthMm: 3_300, angle: 2.1, phase: 2.6 },
      { amplitudeMm: 9, wavelengthMm: 1_700, angle: 4.0, phase: 0.2 },
    ],
  },
} as const;
