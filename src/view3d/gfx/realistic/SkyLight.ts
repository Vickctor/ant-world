import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mix, pmremTexture, renderGroup, uniform, vec3 } from 'three/tsl';
import {
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  type Node,
  RGBAFormat,
} from 'three/webgpu';

/** The photographed forest light (CC0; public/sample/SOURCES.md), under the app's base URL. */
const SKY_FILE = 'sample/shady_patch.hdr';

export async function loadSky(baseUrl: string): Promise<DataTexture> {
  const picture = await new HDRLoader().loadAsync(`${baseUrl}${SKY_FILE}`);
  picture.mapping = EquirectangularReflectionMapping;
  return picture;
}

/**
 * The light of a photographed forest all round (MR-01): it fills the shadows and shines back
 * from what is smooth. The picture is scaled to a mean of 1, so `strength` alone says how much
 * light there is; `tint` colours it, and `softness` blends its bright and dark sides into one
 * even glow, as under clouds or at night. Without the picture the glow is even.
 *
 * The uniforms belong to the render, not to the objects: three.js skips the objects' own ones
 * where nothing about the object changed.
 */
export class SkyLight {
  readonly strength = uniform(0).setGroup(renderGroup);
  readonly tint = uniform(new Color(1, 1, 1)).setGroup(renderGroup);
  readonly softness = uniform(0).setGroup(renderGroup);
  #node: Node<'vec3'>;
  #picture: DataTexture;

  constructor(picture: DataTexture | null = null) {
    this.#picture = picture ?? evenSky();
    this.#node = this.#build();
  }

  /** For `scene.environmentNode`. */
  get node(): Node<'vec3'> {
    return this.#node;
  }

  /**
   * A picture that came late: a new node, which the scene must be given. The materials are
   * compiled again with it; the old light's texture stays until they are.
   */
  show(picture: DataTexture): void {
    this.#picture = picture;
    this.#node = this.#build();
  }

  dispose(): void {
    this.#picture.dispose();
  }

  #build(): Node<'vec3'> {
    const sky = pmremTexture(this.#picture) as unknown as Node<'vec3'>;
    const seen = sky.mul(1 / meanLight(this.#picture));
    return mix(seen, vec3(1), this.softness).mul(this.tint).mul(this.strength) as Node<'vec3'>;
  }
}

function evenSky(): DataTexture {
  const [width, height] = [64, 32];
  const one = DataUtils.toHalfFloat(1);
  const texels = new Uint16Array(width * height * 4).fill(one);
  const sky = new DataTexture(texels, width, height, RGBAFormat, HalfFloatType);
  sky.mapping = EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  return sky;
}

/** The mean luminance over the sphere: rows near the poles cover less of it. */
function meanLight(sky: DataTexture): number {
  const { data, width, height } = sky.image as {
    data: Uint16Array;
    width: number;
    height: number;
  };
  let sum = 0;
  let weights = 0;
  const step = 4;
  for (let y = 0; y < height; y += step) {
    const weight = Math.sin(((y + 0.5) / height) * Math.PI);
    for (let x = 0; x < width; x += step) {
      const at = (y * width + x) * 4;
      const channel = (k: number) => DataUtils.fromHalfFloat(data[at + k] ?? 0);
      sum += weight * (0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2));
      weights += weight;
    }
  }
  return Math.max(1e-3, sum / Math.max(1e-6, weights));
}
