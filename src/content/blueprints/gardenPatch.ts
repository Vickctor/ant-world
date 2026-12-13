/**
 * The garden patch at the lawn edge (ADR-0011, docs/ARCHITECTURE.md "Méretek"). Millimetres,
 * x to the right, z towards the default camera, the patch centred on the origin. The surface
 * terrain model (M1-01) builds on this; until then the measurement scene (M0-07) does.
 */
export const GARDEN_PATCH = {
  sizeMm: 500,
  /** The nest entrance, relative to the patch centre (x, z). */
  entranceMm: [30, 35],
  /** The lawn covers the far side of the patch, behind this wavy line (z). */
  lawnEdgeZMm: -30,
} as const;
