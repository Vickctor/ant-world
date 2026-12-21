import { SeededRng } from '@domain/core/SeededRng';
import {
  DETAIL_NOW,
  DETAIL_PAST,
  DETAIL_UNSEEN,
  type DetailLevel,
} from '@domain/world/ForestRegions';
import type { DetailLevels } from '../../scene/forest/farForestMesh';

export { DETAIL_NOW, DETAIL_PAST, DETAIL_UNSEEN };

export const REGION_SIZES_MM = [250, 500, 1_000] as const;
export type RegionSizeMm = (typeof REGION_SIZES_MM)[number];

/** What a colony of a few weeks has walked: a circle round the nest and a few paths out. */
const EXPLORED_RADIUS_MM = 3_000;
const PATHS = 5;
const PATH_FROM_MM = 2_600;
const PATH_TO_MM = [5_500, 8_500] as const;
const PATCH_STEP_MM = 500;
const PATCH_RADIUS_MM = 350;
const PATHS_SEED = 0x9a7e5;

/**
 * Which detail each region of the 20 × 20 m forest is drawn with (M7-02b): now seen where the
 * fine 2 × 2 m forest lies (the ants are there), seen long ago in the explored circle and
 * along the paths, unseen elsewhere. A region takes the level of its centre.
 */
export class DetailMap implements DetailLevels {
  readonly regionMm: number;
  readonly side: number;
  readonly levels: Uint8Array;
  readonly #half: number;

  constructor(halfMm: number, innerHalfMm: number, regionMm: number) {
    this.regionMm = regionMm;
    this.#half = halfMm;
    this.side = Math.ceil((2 * halfMm) / regionMm);
    this.levels = new Uint8Array(this.side * this.side);
    const patches = explorePatches();
    for (let j = 0; j < this.side; j++) {
      for (let i = 0; i < this.side; i++) {
        const x = -halfMm + (i + 0.5) * regionMm;
        const z = -halfMm + (j + 0.5) * regionMm;
        this.levels[j * this.side + i] = levelAt(x, z, innerHalfMm, patches, regionMm);
      }
    }
  }

  /** The level at ground point (x, z), mm. */
  at(x: number, z: number): DetailLevel {
    const i = Math.min(this.side - 1, Math.max(0, Math.floor((x + this.#half) / this.regionMm)));
    const j = Math.min(this.side - 1, Math.max(0, Math.floor((z + this.#half) / this.regionMm)));
    return (this.levels[j * this.side + i] ?? DETAIL_UNSEEN) as DetailLevel;
  }

  /** How many regions hold `level`. */
  count(level: DetailLevel): number {
    let n = 0;
    for (const value of this.levels) if (value === level) n++;
    return n;
  }
}

function levelAt(
  x: number,
  z: number,
  innerHalfMm: number,
  patches: readonly (readonly [number, number])[],
  regionMm: number,
): DetailLevel {
  const reach = regionMm / 2;
  if (Math.max(Math.abs(x), Math.abs(z)) < innerHalfMm + reach) return DETAIL_NOW;
  if (Math.hypot(x, z) < EXPLORED_RADIUS_MM) return DETAIL_PAST;
  for (const [px, pz] of patches) {
    if (Math.hypot(x - px, z - pz) < PATCH_RADIUS_MM + reach) return DETAIL_PAST;
  }
  return DETAIL_UNSEEN;
}

/** The far patches the scouts walked, along a few winding paths out of the circle. */
function explorePatches(): [number, number][] {
  const rng = new SeededRng(PATHS_SEED);
  const out: [number, number][] = [];
  for (let p = 0; p < PATHS; p++) {
    let angle = (p / PATHS) * Math.PI * 2 + rng.float() * 0.8;
    const to = PATH_TO_MM[0] + rng.float() * (PATH_TO_MM[1] - PATH_TO_MM[0]);
    for (let r = PATH_FROM_MM; r < to; r += PATCH_STEP_MM) {
      angle += (rng.float() - 0.5) * 0.25;
      out.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
  }
  return out;
}
