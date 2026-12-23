import { createGltfLoader } from '../gfx/gltf';
import { type Object3D, type Texture, TextureLoader } from '../gfx/three';
import type { AssetSource } from './AssetSource';
import type { RuntimeManifest } from './RuntimeManifest';

const EMPTY_MANIFEST: RuntimeManifest = { version: 1, assets: {}, groups: {} };

/**
 * Loads the files `pnpm assets:build` wrote to public/assets. The manifest is fetched without
 * the cache (its name never changes); the models and textures have content hashes in their
 * names, so the browser may keep them.
 */
export class HttpAssetSource implements AssetSource {
  readonly #base: string;
  readonly #gltf = createGltfLoader();
  readonly #textures = new TextureLoader();

  /** `base`: the folder of manifest.json, ending in a slash (e.g. `/assets/`). */
  constructor(base: string) {
    this.#base = base;
  }

  async manifest(): Promise<RuntimeManifest> {
    const response = await fetch(`${this.#base}manifest.json`, { cache: 'no-cache' });
    if (!response.ok) {
      console.warn(`Asset manifest missing (${response.status}); run pnpm assets:build`);
      return EMPTY_MANIFEST;
    }
    return (await response.json()) as RuntimeManifest;
  }

  /** The full address of a file the manifest names. */
  address(url: string): string {
    return `${this.#base}${url}`;
  }

  async model(url: string): Promise<Object3D> {
    const gltf = await this.#gltf.loadAsync(`${this.#base}${url}`);
    return gltf.scene;
  }

  texture(url: string): Promise<Texture> {
    return this.#textures.loadAsync(`${this.#base}${url}`);
  }

  async binary(url: string): Promise<ArrayBuffer> {
    const response = await fetch(`${this.#base}${url}`);
    if (!response.ok) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    return response.arrayBuffer();
  }
}
