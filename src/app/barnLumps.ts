import type { PlantNav } from '@domain/world/PlantNav';
import type { PlantStem } from '@domain/world/PlantStem';

/** The shell round the aphids: how far off the stalk, how close its lumps, the slit left open. */
const SHELL = {
  /** Room for the aphids and the ants tending them (mm). */
  offMm: 3,
  /** Between the lumps' middles, round the shell and up it (mm). */
  spacingMm: 1.45,
  /** The ants' way in, on the leaf's side: half its width (radians). The player sees in there. */
  slitRad: 0.55,
  /** The lumps' places waver by this much (mm). */
  waverMm: 0.2,
} as const;
/** Floats of a lump: its middle (mm). */
const LUMP_FLOATS = 3;

/**
 * Where the aphid barn's lumps of soil lie (M3-02b, ADR-0057): rings round the part of the
 * stalk where the aphids sit, from the bottom up, in the order the ants put them on; as many
 * are drawn as the shell's progress says.
 */
export function barnLumps(plants: readonly PlantNav[]): Float32Array[] {
  return plants.map(({ stem }) => shellOf(stem));
}

function shellOf(stem: PlantStem): Float32Array {
  const from = stem.aphidsFromMm;
  const rings = Math.max(1, Math.round((stem.aphidsToMm - from) / SHELL.spacingMm));
  const point = new Float32Array(6);
  const lumps: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const s = from + ring * SHELL.spacingMm;
    stem.surfacePoint(s, 0, point, 0);
    const around = Math.max(6, Math.round((2 * Math.PI * (SHELL.offMm + 1)) / SHELL.spacingMm));
    for (let k = 0; k < around; k++) {
      // Every other ring is turned by half a lump, as bricks are laid.
      const angle = ((k + (ring % 2) / 2) / around) * 2 * Math.PI;
      const off = Math.min(angle, 2 * Math.PI - angle);
      if (off < SHELL.slitRad) continue;
      stem.surfacePoint(s, angle, point, 0);
      const out = SHELL.offMm + SHELL.waverMm * Math.sin(ring * 2.3 + k * 4.1);
      for (let axis = 0; axis < LUMP_FLOATS; axis++) {
        lumps.push((point[axis] ?? 0) + (point[axis + 3] ?? 0) * out);
      }
    }
  }
  return Float32Array.from(lumps);
}
