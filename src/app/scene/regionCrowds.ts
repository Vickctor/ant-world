import { ANT_CASTE_QUEEN, ANT_CASTE_SOLDIER } from '@application/SnapshotBuffer';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import type { CrowdLodOptions } from '@view3d/crowd/CrowdLod';
import { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import type { RenderQuality } from '@view3d/gfx/QualityTier';
import type { DataTexture } from '@view3d/gfx/three';

/** The other insects' levels of detail (M1-11, ADR-0029): their models have three. */
export const PREY_LOD: CrowdLodOptions = {
  handoverPx: [80, 24],
  hysteresis: 0.15,
  bodyMm: 4,
  marginMm: 4,
};

/**
 * The ants' four levels (MR-03; docs/ASSETS.md): every hair on a few ants drawn longer than
 * 150 px (`hairyAnts`), the whole ant down to 60 px (close up), the middle one down to 20 px (the usual
 * views), the simplest below. A worker is about 4 mm long.
 */
const ANT_LOD: CrowdLodOptions = { ...PREY_LOD, handoverPx: [150, 60, 20] };

/**
 * A soldier's length against a worker's (M8-01b, estimate): the largest workers of the black
 * garden ant are about a quarter longer than the usual ones, and their heads no bigger for it.
 */
const SOLDIER_SCALE = 1.25;

/**
 * Makes the colony's crowds: the ants of one region, drawn with the workers' model or the
 * queen's (M2-01); a caste sized 0 is left to the other crowd. `alone`: a single ant, the one
 * whose eye the camera is at (M9-01).
 */
export type CrowdMaker = (region: number, queen: boolean, alone?: boolean) => RegionCrowd;

export function crowdMaker(
  loader: AssetLoader,
  colors: DataTexture,
  capacity: number,
  quality: Pick<RenderQuality, 'hairyAnts'>,
): CrowdMaker {
  const lod: CrowdLodOptions = { ...ANT_LOD, mostFinest: quality.hairyAnts };
  return (region, queen, alone = false) => {
    const casteScales = [queen ? 0 : 1];
    casteScales[ANT_CASTE_QUEEN] = queen ? 1 : 0;
    casteScales[ANT_CASTE_SOLDIER] = queen ? 0 : SOLDIER_SCALE;
    return new RegionCrowd(loader, queen ? 'ant_queen' : 'ant_worker', colors, {
      region,
      capacity: alone ? 1 : capacity,
      casteScales,
      carries: true,
      gestures: alone,
      lod: alone ? { ...lod, always: true } : lod,
    });
  };
}
