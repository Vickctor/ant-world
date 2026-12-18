import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GardenGround } from '@domain/world/GardenGround';

/** The old patch stays as the clearing in the middle. */
export const CLEARING_HALF_MM = GARDEN_PATCH.sizeMm / 2;

/** Outline harmonics (k, amplitude as a share of the radius, phase): wavy, never round. */
type Wobble = readonly (readonly [number, number, number])[];
const CLEARING_WOBBLE: Wobble = [
  [2, 0.09, 0.7],
  [3, 0.07, 2.4],
  [5, 0.05, 4.1],
  [8, 0.025, 1.2],
];
const BARE_WOBBLE: Wobble = [
  [2, 0.16, 1.9],
  [3, 0.11, 0.3],
  [5, 0.07, 3.3],
  [7, 0.04, 5.0],
];
/** The bare, trodden soil round the entrance: centre and mean radius (mm). */
const BARE = { x: 15, z: 30, radiusMm: 150, blendMm: 22 } as const;
/** The clearing's mean radius, and how wide its edge blends into the forest floor (mm). */
const CLEARING_RADIUS_MM = CLEARING_HALF_MM * 1.02;
const EDGE_BLEND_MM = 90;
/** The forest floor's cover: mostly grass and moss, with a few bare, leafy patches. */
const COVER_MIN = 0.55;

/** How far (mm) a point lies beyond a wavy outline round (cx, cz); negative inside. */
function beyondOutline(
  x: number,
  z: number,
  cx: number,
  cz: number,
  radius: number,
  wobble: Wobble,
): number {
  const dx = x - cx;
  const dz = z - cz;
  const angle = Math.atan2(dz, dx);
  let edge = 1;
  for (const [k, amplitude, phase] of wobble) edge += amplitude * Math.sin(k * angle + phase);
  return Math.hypot(dx, dz) - radius * edge;
}

/** How far (mm) a point lies beyond the clearing's wavy edge; negative inside it. */
export function beyondClearing(x: number, z: number): number {
  return beyondOutline(x, z, 0, 0, CLEARING_RADIUS_MM, CLEARING_WOBBLE);
}

/**
 * The measurement scene's ground with a forest round the old patch (M7-01): a wavy patch of
 * bare, trodden soil round the entrance, grass round it, and beyond the clearing's wavy edge
 * a green floor with bare patches. A stand-in for the forest areas of M7-02; the game's own
 * ground is unchanged.
 */
export class ForestGround extends GardenGround {
  // No own fields: the base constructor samples `lawn` before they would be set.
  override lawn(x: number, z: number): number {
    const bare = beyondOutline(x, z, BARE.x, BARE.z, BARE.radiusMm, BARE_WOBBLE);
    const grass = Math.min(1, Math.max(0, 0.5 + bare / (2 * BARE.blendMm)));
    const out = beyondClearing(x, z);
    if (out <= 0) return grass;
    const t = Math.min(1, out / EDGE_BLEND_MM);
    const patches =
      Math.sin(x * 0.011 + 1.3) * Math.sin(z * 0.009 + 0.4) + 0.5 * Math.sin((x + z) * 0.023);
    const cover = Math.min(1, Math.max(COVER_MIN, 0.85 + 0.3 * patches));
    return grass + (cover - grass) * t;
  }
}
