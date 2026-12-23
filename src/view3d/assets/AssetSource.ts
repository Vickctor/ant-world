import type { Object3D, Texture } from '../gfx/three';
import type { RuntimeManifest } from './RuntimeManifest';

/**
 * Where the loader gets its files: over HTTP in the game (`HttpAssetSource`), from memory in
 * the tests. URLs are the manifest's, relative to it.
 */
export interface AssetSource {
  manifest(): Promise<RuntimeManifest>;
  /** The scene of a .glb file; node names are kept. */
  model(url: string): Promise<Object3D>;
  /** A picture, decoded; `flipped`: its first row is the bottom one, as three.js reads UVs. */
  texture(url: string, flipped: boolean): Promise<Texture>;
  /** Raw bytes (a baked bone table). */
  binary(url: string): Promise<ArrayBuffer>;
}
