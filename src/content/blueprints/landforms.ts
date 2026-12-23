/**
 * The clearing's relief (M9-01c, ADR-0125), by hand, millimetres: hills in the meadow and round
 * the clearing, and a rain-washed gully from the meadow's edge down to a hollow in front. The
 * entrance, the midden and the strip over the nest slice (z 35, x −120 … 180) keep the height
 * they always had.
 */
export const LANDFORMS = {
  bumps: [
    // The meadow's hills.
    { x: -70, z: -215, radiusMm: 115, heightMm: 24 },
    { x: 70, z: -190, radiusMm: 85, heightMm: 13 },
    { x: 205, z: -205, radiusMm: 110, heightMm: 19 },
    { x: -230, z: -130, radiusMm: 95, heightMm: 15 },
    { x: 232, z: -30, radiusMm: 72, heightMm: 12 },
    // In front.
    { x: 120, z: 215, radiusMm: 90, heightMm: 15 },
    { x: -205, z: 200, radiusMm: 80, heightMm: 13 },
    // The hollow the gully runs into.
    { x: -12, z: 208, radiusMm: 74, heightMm: -19 },
    // Under the trees round the clearing.
    { x: -420, z: 60, radiusMm: 190, heightMm: 30 },
    { x: 430, z: 170, radiusMm: 170, heightMm: 24 },
    { x: 60, z: 420, radiusMm: 160, heightMm: 22 },
    { x: 20, z: -470, radiusMm: 200, heightMm: 32 },
    { x: -480, z: -430, radiusMm: 210, heightMm: 27 },
    { x: 560, z: -230, radiusMm: 180, heightMm: 26 },
    { x: -350, z: 480, radiusMm: 180, heightMm: 24 },
    { x: 430, z: 620, radiusMm: 230, heightMm: 34 },
    { x: 280, z: -720, radiusMm: 210, heightMm: 30 },
    { x: -720, z: -60, radiusMm: 200, heightMm: 28 },
    { x: 760, z: 120, radiusMm: 190, heightMm: -22 },
    { x: -200, z: -760, radiusMm: 190, heightMm: -20 },
    { x: -120, z: 760, radiusMm: 200, heightMm: -21 },
  ],
  gullies: [
    {
      points: [-250, -4, -186, 18, -146, 62, -128, 120, -112, 180, -72, 214, -30, 212],
      floorMm: 7,
      wallMm: 11,
      depthMm: { head: 9, end: 17 },
    },
  ],
} as const;

/** The rain gathers in the hollow in front and never quite dries up (M9-01e). */
export const POOLS = [{ x: -12, z: 208, radiusMm: 48, levelMm: -13 }] as const;
