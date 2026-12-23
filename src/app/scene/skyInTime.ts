import { loadSky } from '@view3d/gfx/realistic/SkyLight';
import type { DataTexture } from '@view3d/gfx/three';

/** The scene starts without the photographed light when it takes longer than this. */
const WAIT_MS = 3_000;

export interface SkyInTime {
  /** The photographed light, or null: it is late, or did not load. */
  readonly sky: DataTexture | null;
  /** The late one, once it is there; null when it was in time or did not load. */
  readonly late: Promise<DataTexture | null>;
}

/** Loads the photographed light (MR-01) without holding the start up for it. */
export async function skyInTime(baseUrl: string, waitMs = WAIT_MS): Promise<SkyInTime> {
  const loading = loadSky(baseUrl).catch((error: unknown) => {
    console.warn('Hangyavilág: no photographed light', error);
    return null;
  });
  const limit = new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs));
  const sky = await Promise.race([loading, limit]);
  return { sky, late: sky ? Promise.resolve(null) : loading };
}
