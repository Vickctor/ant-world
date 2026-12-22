import {
  BONE_TABLE_BONES,
  BONE_TABLE_FPS,
  BONE_TABLE_FRAMES,
  TEXELS_PER_BONE,
} from '../crowd/antRig';
import { crowdClips } from '../crowd/crowdClips';
import { buildPlaceholderAnt } from '../crowd/placeholderAnt';
import { bakePlaceholderClips } from '../crowd/syntheticClips';
import { createBoneTableTexture } from '../gfx/BoneTableTexture';
import { createPlaceholderMaterial, createSolidTexture } from '../gfx/materials/PaletteMaterial';
import { configureTiledTexture } from '../gfx/realistic/ScanMaps';
import {
  BoxGeometry,
  type BufferGeometry,
  type DataTexture,
  type Material,
  NoColorSpace,
  SphereGeometry,
  type Texture,
} from '../gfx/three';
import type { CreatureData, PropData } from './AssetLoader';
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
  #creature: CreatureData | null = null;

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

  /**
   * The stand-in of a rigged model: the TypeScript placeholder ant with its synthetic clips
   * (docs/ASSETS.md), the same for every creature until there is a second one.
   */
  creature(): CreatureData {
    if (!this.#creature) {
      const table = bakePlaceholderClips();
      const boneTable: DataTexture = createBoneTableTexture(
        table.texels,
        BONE_TABLE_FRAMES,
        BONE_TABLE_BONES * TEXELS_PER_BONE,
      );
      const mesh = buildPlaceholderAnt();
      this.#creature = {
        lods: [mesh, mesh, mesh],
        boneTable,
        animation: {
          clips: crowdClips(table.clips),
          strideMm: table.strideLengthMm,
          fps: BONE_TABLE_FPS,
        },
        size: boundsOf(mesh.positions),
      };
    }
    return this.#creature;
  }

  /** A 1 × 1 texture of `color` (cached). */
  texture(color: string): Texture {
    return this.#cached(color, () => createSolidTexture(color));
  }

  /**
   * The 1 × 1 stand-in of the scan `id`, sampled the way the scan will be. Each scan has its
   * own even if the colours are the same: a material binds one shared texture only once, and
   * could not swap the scans apart later.
   */
  scan(id: string, color: string, data: boolean): Texture {
    return this.#cached(`scan ${id}`, () => {
      const texture = createSolidTexture(color);
      if (data) texture.colorSpace = NoColorSpace;
      configureTiledTexture(texture, data);
      return texture;
    });
  }

  #cached(key: string, create: () => Texture): Texture {
    let texture = this.#textures.get(key);
    if (!texture) {
      texture = create();
      this.#textures.set(key, texture);
    }
    return texture;
  }

  dispose(): void {
    for (const geometry of this.#geometries) geometry.dispose();
    for (const material of this.#materials.values()) material.dispose();
    for (const texture of this.#textures.values()) texture.dispose();
    this.#geometries.length = 0;
    this.#creature?.boneTable.dispose();
    this.#creature = null;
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

/** Width, height, depth of xyz triples. */
export function boundsOf(positions: Float32Array): [number, number, number] {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const v = positions[i + axis] ?? 0;
      min[axis] = Math.min(min[axis] ?? v, v);
      max[axis] = Math.max(max[axis] ?? v, v);
    }
  }
  return [0, 1, 2].map((axis) => (max[axis] ?? 0) - (min[axis] ?? 0)) as [number, number, number];
}

function triangleCount(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  return (index ? index.count : geometry.getAttribute('position').count) / 3;
}
