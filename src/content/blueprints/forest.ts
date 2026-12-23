import { BIG_FOREST } from './bigForest';
import { FOREST_AREA_MAP } from './forestAreas';
import { GARDEN_PATCH } from './gardenPatch';
import { LANDFORMS, POOLS } from './landforms';

/**
 * The colony's world from M7-02 (ADR-0088): a 2 × 2 m mixed forest with the old garden patch,
 * unchanged, as a clearing in its middle. The same forest in every game: its things are laid
 * out from `layoutSeed`. The numbers come from the M7-01 measurement scene.
 */
export const FOREST = {
  ...GARDEN_PATCH,
  sizeMm: 2_000,
  landforms: LANDFORMS,
  pools: POOLS,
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
      { x: 620, z: -550, radiusMm: 120, species: 'pine' },
      // An old oak (M5-02f): its acorns fall round it in autumn.
      { x: -700, z: 480, radiusMm: 85, species: 'oak' },
    ],
    layoutSeed: 0x0f0e57,
    /**
     * What the forest's plants are (M5-02f, ADR-0093), as in a Central European mixed wood's
     * edge: brambles and raspberries the most, bilberry, hazel and blackthorn fewer; most young
     * trees pines, some oaks and wild fruit trees; a third of the clumps wild strawberries.
     */
    species: {
      bushes: { raspberry: 3, blackberry: 3, bilberry: 2, hazel: 1.5, sloe: 1.5 },
      saplings: { pine: 4, oak: 2, apple: 1.5, pear: 1.5 },
      strawberryShare: 0.3,
    },
    /**
     * In the clearing's sun, near the nest (M5-02f, ADR-0093): wild strawberries on the bare
     * soil round the entrance, a raspberry and a wild apple at the patch's sides. Clear of the
     * patch's stones, leaves, plants, the entrance and the midden.
     */
    clearingPlants: {
      bushes: [{ x: -215, z: 80, radiusMm: 36, species: 'raspberry' }],
      saplings: [{ x: 170, z: 110, heightMm: 340, species: 'apple' }],
      strawberries: [
        { x: -38, z: 8 },
        { x: 62, z: 108 },
        { x: -92, z: 78 },
      ],
    },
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
  /** The 20 m forest round it (M7-02c, ADR-0095). */
  outer: BIG_FOREST,
  /** Its ferny, mossy and flowery parts (M7-04). */
  areas: FOREST_AREA_MAP,
} as const;
