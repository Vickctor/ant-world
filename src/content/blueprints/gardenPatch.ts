/**
 * The garden patch at the lawn edge (ADR-0011, docs/ARCHITECTURE.md "Méretek"), composed by
 * hand: the same garden in every game. Millimetres, x to the right, z towards the default
 * camera, the patch centred on the origin. Stone and leaf variants pick one of their models;
 * a 4 mm worker next to a 40 mm leaf is the real scale.
 */
export const GARDEN_PATCH = {
  sizeMm: 500,
  cellMm: 5,
  relief: [
    { amplitudeMm: 2.6, a: [0.019, 0, 0.7], b: [0, 0.016, 2.1] },
    { amplitudeMm: 1.1, a: [0.051, 0.037, 4], b: [-0.029, 0.063, 1.3] },
    { amplitudeMm: 0.35, a: [0.17, 0, 5.2], b: [0, 0.15, 0.4] },
  ],
  edgeFalloff: 0.8,
  lawn: {
    edgeZMm: -30,
    waves: [
      { amplitudeMm: 22, k: 0.012, phase: 1.9 },
      { amplitudeMm: 9, k: 0.037, phase: 3.6 },
    ],
    blendMm: 10,
    raiseMm: 2,
  },
  entrance: {
    x: 30,
    z: 35,
    moundHeightMm: 6,
    moundRadiusMm: 15,
    moundWidthMm: 8,
    holeRadiusMm: 5,
    holeDepthMm: 7,
  },
  midden: { x: 92, z: 70, radiusMm: 14 },
  stones: [
    { x: -160, z: 120, radiusMm: 22, variant: 0, yaw: 0.4 },
    { x: -96, z: 152, radiusMm: 9, variant: 1, yaw: 2.2 },
    { x: 122, z: 150, radiusMm: 16, variant: 2, yaw: 5.1 },
    { x: -186, z: -40, radiusMm: 14, variant: 1, yaw: 1.1 },
    { x: 192, z: 38, radiusMm: 24, variant: 0, yaw: 3.3 },
    { x: -42, z: -152, radiusMm: 11, variant: 2, yaw: 0.9 },
    { x: 66, z: -172, radiusMm: 8, variant: 0, yaw: 4.4 },
    { x: -22, z: 98, radiusMm: 6, variant: 1, yaw: 2.8 },
    // The flat stone over the sun chamber (M3-02b, NEST_SLICE.sunChamber), in the slice's plane.
    { x: 74, z: 35, radiusMm: 13, variant: 1, yaw: 0.2 },
  ],
  leaves: [
    { x: -62, z: 42, variant: 0, yaw: 0.6, scale: 1 },
    { x: 142, z: 96, variant: 1, yaw: 2.4, scale: 0.9 },
    { x: -204, z: 182, variant: 2, yaw: 4.1, scale: 1.15 },
    { x: 212, z: -168, variant: 0, yaw: 1.7, scale: 0.85 },
    { x: -132, z: 8, variant: 1, yaw: 5.6, scale: 1.05 },
    { x: 38, z: 132, variant: 2, yaw: 3.2, scale: 0.95 },
    { x: -30, z: -62, variant: 0, yaw: 2.9, scale: 1.1 },
    { x: 104, z: -38, variant: 1, yaw: 0.2, scale: 0.8 },
    { x: -212, z: -150, variant: 2, yaw: 1.3, scale: 1 },
    { x: 182, z: 204, variant: 1, yaw: 3.8, scale: 1.2 },
  ],
  // The other dandelions start without aphids; the ants settle some on them (M2-08b, M10-05).
  plants: [
    { kind: 'dandelion', x: 150, z: -105, radiusMm: 48, yaw: 0.8 },
    { kind: 'dandelion', x: -150, z: -95, radiusMm: 40, yaw: 2.3 },
    { kind: 'dandelion', x: 10, z: -195, radiusMm: 40, yaw: 4.6 },
  ],
  grassSeed: 0x6a72,
} as const;
