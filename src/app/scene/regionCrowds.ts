import { ANT_CASTE_QUEEN } from '@application/SnapshotBuffer';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import type { CrowdLodOptions } from '@view3d/crowd/CrowdLod';
import { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import type { DataTexture } from '@view3d/gfx/three';

/**
 * The ants' levels of detail (M1-11, ADR-0029; docs/ASSETS.md): the full model while an ant is
 * drawn longer than 60 px (close up), the middle one down to 18 px (the usual views), the
 * simplest below; 15 % hysteresis. A worker is about 4 mm long.
 */
export const CROWD_LOD: CrowdLodOptions = {
  handoverPx: [60, 18],
  hysteresis: 0.15,
  bodyMm: 4,
  marginMm: 4,
};

/**
 * The colony's ants in one region, drawn with the workers' model or the queen's (M2-01): a
 * caste sized 0 is left to the other crowd.
 */
export function regionCrowd(
  loader: AssetLoader,
  colors: DataTexture,
  capacity: number,
  region: number,
  queen: boolean,
): RegionCrowd {
  const casteScales = Array.from({ length: ANT_CASTE_QUEEN + 1 }, (_, caste) =>
    (caste === ANT_CASTE_QUEEN) === queen ? 1 : 0,
  );
  return new RegionCrowd(loader, queen ? 'ant_queen' : 'ant_worker', colors, {
    region,
    capacity,
    casteScales,
    lod: CROWD_LOD,
  });
}
