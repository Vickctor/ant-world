import type { AssetId } from '@view3d/assets/AssetLoader';
import { GltfAssetLoader } from '@view3d/assets/GltfAssetLoader';
import { HttpAssetSource } from '@view3d/assets/HttpAssetSource';
import { PlaceholderFactory } from '@view3d/assets/PlaceholderFactory';
import { GROUND_TEXTURES } from '@view3d/assets/scanMaps';
import { loadSky } from '@view3d/gfx/realistic/SkyLight';
import type { DataTexture } from '@view3d/gfx/three';
import { PREY_ASSETS } from './preyAssets';

/** The scene starts without the photographed light and soil when they take longer than this. */
const WAIT_MS = 3_000;

export interface SkyInTime {
  /** The photographed light, or null: it is late, or did not load. */
  readonly sky: DataTexture | null;
  /** The late one, once it is there; null when it was in time or did not load. */
  readonly late: Promise<DataTexture | null>;
}

/** What the first frame shows: the ground, and the colony. The rest comes while the game runs. */
const START_ASSETS: readonly AssetId[] = [...GROUND_TEXTURES, 'ant_worker', 'ant_queen'];

/** What the scene is built from: the game's assets and the photographed light. */
export interface Surfaces {
  readonly loader: GltfAssetLoader;
  readonly light: SkyInTime;
}

/**
 * Loads the asset list, then the light and the scanned soils (MR-01, MR-02) and the
 * ants, without holding the start up for them: what is late shows even and plain, or not at all,
 * until it comes.
 */
export async function surfacesInTime(source: HttpAssetSource, waitMs = WAIT_MS): Promise<Surfaces> {
  const manifest = await source.manifest();
  const loader = new GltfAssetLoader(manifest, source, new PlaceholderFactory());
  const limit = new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs));
  const [light] = await Promise.all([
    skyInTime(manifest.sky ? source.address(manifest.sky) : null, limit),
    Promise.race([loader.preload(START_ASSETS), limit]),
  ]);
  // On its way while the scene is built: the loading screen waits for these too (ADR-0152).
  void loader.preload(PREY_ASSETS);
  return { loader, light };
}

/** The game's own, from its folder of assets. */
export function loadSurfaces(): Promise<Surfaces> {
  return surfacesInTime(new HttpAssetSource(`${import.meta.env.BASE_URL}assets/`));
}

async function skyInTime(url: string | null, limit: Promise<null>): Promise<SkyInTime> {
  if (!url) return { sky: null, late: Promise.resolve(null) };
  const loading = loadSky(url).catch((error: unknown) => {
    console.warn('Hangyavilág: no photographed light', error);
    return null;
  });
  const sky = await Promise.race([loading, limit]);
  return { sky, late: sky ? Promise.resolve(null) : loading };
}
