import { GARDEN_PATCH } from './gardenPatch';

/**
 * The colony's world from M7-02 (ADR-0088): a 2 × 2 m mixed forest with the old garden patch,
 * unchanged, as a clearing in its middle. The same forest in every game: its things are laid
 * out from `layoutSeed`. The numbers come from the M7-01 measurement scene.
 */
export const FOREST = {
  ...GARDEN_PATCH,
  sizeMm: 2_000,
  forest: {
    patchMm: GARDEN_PATCH.sizeMm,
    clearing: {
      radiusMm: 255,
      blendMm: 90,
      waves: [
        [2, 0.09, 0.7],
        [3, 0.07, 2.4],
        [5, 0.05, 4.1],
        [8, 0.025, 1.2],
      ],
    },
    floor: { coverMin: 0.55, cover: 0.85, patchy: 0.3 },
    trunks: [
      { x: 620, z: -550, radiusMm: 120 },
      { x: -700, z: 480, radiusMm: 85 },
    ],
    layoutSeed: 0x0f0e57,
    perM2: {
      saplings: 3,
      bushes: 4,
      logs: 1.2,
      stones: 4,
      flowerClumps: 9,
      mushrooms: 10,
      ferns: 12,
      moss: 8,
    },
  },
} as const;
