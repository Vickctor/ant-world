/**
 * What the ants climb on each kind of garden plant (M1-07, ADR-0025): one leaf of the rosette
 * from its tip to the stalk, then the flower stalk up to the aphids. In the model's own
 * millimetres and axes (Blender: x and y on the ground, z up), before the blueprint turns the
 * plant by its yaw. The recipe builds the model from the same numbers
 * (assets-src/recipes/garden_props.py, the constants above `build`);
 * tests/content/plantShapes.test.ts compares the two.
 */
export const PLANT_SHAPES = {
  dandelion: {
    /** The leaf the ants walk on: its direction (radians about z), length and lift. */
    pathLeaf: {
      yaw: Math.PI,
      lengthMm: 44,
      offsetMm: 1.5,
      /** Its underside along the midrib: base + arch × t(1 − t), t from base to tip. */
      liftMm: [0.3, 6.5],
      thicknessMm: 0.45,
    },
    /** The flower stalk's axis and radius at each point. */
    stalk: {
      points: [
        [0, 0, 0.12],
        [2.5, 1, 40],
        [5, 1.8, 80],
        [6, 2, 105],
      ],
      radiiMm: [1.6, 1.5, 1.35, 1.2],
    },
    /**
     * Where the aphids sit: this far above the stalk's foot (mm), below the flower head, as
     * Aphis colonies do on a flower stalk.
     */
    aphidsMm: [46, 97],
  },
} as const;
