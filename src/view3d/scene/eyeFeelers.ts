import { FOOT, LIMB } from '../crowd/antLooks';
import { beads, limb, mandible } from '../crowd/antParts';
import type { BufferGeometry } from '../gfx/three';

/** Finer than the crowd's finest: these are a hand's breadth from the eye. */
const DETAIL = 2;

/** The parts of herself an ant sees (M9-01); each starts at its joint and runs along +z (mm). */
export interface FeelerShapes {
  readonly scape: BufferGeometry;
  readonly funiculus: BufferGeometry;
  readonly jaw: BufferGeometry;
}

export const SCAPE_MM = 1.5;

/** Slender antennae with a short, dense down instead of the crowd's few long hairs. */
export function buildFeelers(): FeelerShapes {
  const scape = {
    ...{ length: SCAPE_MM, radii: [0.034, 0.024, 0.026, 0.03, 0.034], look: LIMB, bow: 0.12 },
    ...{ hairs: 70, hairMm: 0.018, sides: 20 },
  };
  const funiculus = {
    ...{ length: 1.75, radii: beads(11, 0.024, 0.036, 0.8), look: LIMB, tip: FOOT, bow: 0.2 },
    ...{ hairs: 260, hairMm: 0.016, sides: 20 },
  };
  return {
    scape: limb(scape, 21, DETAIL),
    funiculus: limb(funiculus, 23, DETAIL),
    jaw: mandible(DETAIL),
  };
}
