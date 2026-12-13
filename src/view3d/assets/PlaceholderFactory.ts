import { createPlaceholderMaterial, createSolidTexture } from '../gfx/materials/PaletteMaterial';
import {
  BoxGeometry,
  type BufferGeometry,
  type Material,
  SphereGeometry,
  type Texture,
} from '../gfx/three';
import type { PropData } from './AssetLoader';
import type { PlaceholderSpec } from './RuntimeManifest';

/** What an asset unknown to the manifest looks like: a grey 2 mm box. */
export const UNKNOWN_PLACEHOLDER: PlaceholderSpec = {
  shape: 'box',
  size: [2, 2, 2],
  color: '#bdbdbd',
};

const ELLIPSOID_SEGMENTS = 10;
const ELLIPSOID_RINGS = 6;

/**
 * Stand-ins with the size, shape and colour the manifest gives (docs/ASSETS.md): what a view
 * shows while an asset loads, when its file was never generated, or when loading failed. Each
 * stand-in rests on the ground like the real model. The factory owns and caches them.
 */
export class PlaceholderFactory {
  readonly #props = new Map<string, PropData>();
  readonly #materials = new Map<string, Material>();
  readonly #textures = new Map<string, Texture>();
  readonly #geometries: BufferGeometry[] = [];

  /** The stand-in of prop `key` (cached: the same key gives the same object). */
  prop(key: string, spec: PlaceholderSpec): PropData {
    const cached = this.#props.get(key);
    if (cached) {
      return cached;
    }
    const [width, height, depth] = spec.size;
    const geometry =
      spec.shape === 'box'
        ? new BoxGeometry(width, height, depth)
        : new SphereGeometry(0.5, ELLIPSOID_SEGMENTS, ELLIPSOID_RINGS).scale(width, height, depth);
    geometry.translate(0, height / 2, 0);
    this.#geometries.push(geometry);
    const lod = { geometry, triangles: triangleCount(geometry) };
    const data: PropData = {
      lods: [lod, lod, lod],
      material: this.#material(spec.color),
      size: [width, height, depth],
    };
    this.#props.set(key, data);
    return data;
  }

  /** A 1 × 1 texture of `color` (cached per colour). */
  texture(color: string): Texture {
    let texture = this.#textures.get(color);
    if (!texture) {
      texture = createSolidTexture(color);
      this.#textures.set(color, texture);
    }
    return texture;
  }

  dispose(): void {
    for (const geometry of this.#geometries) geometry.dispose();
    for (const material of this.#materials.values()) material.dispose();
    for (const texture of this.#textures.values()) texture.dispose();
    this.#geometries.length = 0;
    this.#props.clear();
    this.#materials.clear();
    this.#textures.clear();
  }

  #material(color: string): Material {
    let material = this.#materials.get(color);
    if (!material) {
      material = createPlaceholderMaterial(color);
      this.#materials.set(color, material);
    }
    return material;
  }
}

function triangleCount(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  return (index ? index.count : geometry.getAttribute('position').count) / 3;
}
