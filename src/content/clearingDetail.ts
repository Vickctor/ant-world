/**
 * The small things on the clearing's ground (M9-01d, ADR-0125): what an ant walks past between
 * the nest and the wood. The colony's ants walk through and
 * over them; the player's ant climbs the hard ones (M9-07). Millimetres.
 */
export const CLEARING_DETAIL = {
  seed: 0xc1ea,
  /** How many of each on the clearing. */
  counts: {
    plantain: 13,
    clover: 20,
    shoot: 90,
    twig: 46,
    bark: 60,
    pebble: 210,
  },
  /** The nest's trodden yard round the entrance: only the smallest things come nearer. */
  yardMm: 62,
  /** Clear of what already stands there. */
  clearMm: 3,
  /** Stones round a bigger one: how many for each, and how far out in its radii. */
  chips: { perStone: 16, radii: 2.4 },
  /** Round the pool (M9-01e): on its bank, by how near the water (0 … 1). */
  bank: { rushes: 9, moss: 20, mossShare: 0.32, pebbles: 90, from: 0.3, to: 0.95 },
  /** Gravel: a rain-washed fan of small stones. */
  gravel: [
    { x: -150, z: 84, radiusMm: 34, stones: 90 },
    { x: -92, z: 200, radiusMm: 30, stones: 80 },
    { x: 118, z: 172, radiusMm: 32, stones: 70 },
    { x: 196, z: 78, radiusMm: 28, stones: 60 },
    { x: -26, z: 142, radiusMm: 26, stones: 60 },
  ],
  /** Roots laid bare: where each comes out, its way (radians), length and thickness. */
  roots: [
    { x: 164, z: 104, yaw: 2.5, lengthMm: 96, radiusMm: 2.6 },
    { x: 176, z: 118, yaw: 1.5, lengthMm: 80, radiusMm: 2.1 },
    { x: 160, z: 116, yaw: 3.4, lengthMm: 62, radiusMm: 1.8 },
    { x: -238, z: 34, yaw: 0.35, lengthMm: 120, radiusMm: 3.4 },
    { x: -176, z: 152, yaw: 0.1, lengthMm: 104, radiusMm: 2.8 },
    { x: -60, z: 244, yaw: -0.9, lengthMm: 84, radiusMm: 2.6 },
    { x: 214, z: 158, yaw: 3.6, lengthMm: 110, radiusMm: 3 },
    { x: -210, z: -60, yaw: 1.2, lengthMm: 90, radiusMm: 2.6 },
  ],
} as const;
