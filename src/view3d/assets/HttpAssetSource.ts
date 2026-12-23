import { createGltfLoader } from '../gfx/gltf';
import { type Object3D, Texture } from '../gfx/three';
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

  /**
   * Decoded off the main thread, and flipped there: a plain image would be decoded in the
   * middle of the first frame that shows it. Its numbers are kept as they are in the file.
   */
  async texture(url: string, flipped: boolean): Promise<Texture> {
    const picture = await (await this.#file(url)).blob();
    const texture = new Texture(
      await createImageBitmap(picture, {
        imageOrientation: flipped ? 'flipY' : 'none',
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      }),
    );
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
  }

  async binary(url: string): Promise<ArrayBuffer> {
    return (await this.#file(url)).arrayBuffer();
  }

  async #file(url: string): Promise<Response> {
    const response = await fetch(this.address(url));
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response;
  }
}
