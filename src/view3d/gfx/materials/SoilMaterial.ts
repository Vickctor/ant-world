import { float, mix, texture, triplanarTexture, vertexColor } from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  RedFormat,
  RepeatWrapping,
} from 'three/webgpu';
import { tileableNoise } from '../tileableNoise';

const GRAIN_SIZE = 256;
/** The grain texture repeats every 48 mm: about one texel per screen pixel in the slice view. */
const GRAIN_SCALE_PER_MM = 1 / 48;
/** Ambient occlusion never darkens below this, so the black ants stay readable in tunnels. */
const MIN_OCCLUSION = 0.55;

/**
 * The soil material (docs/ASSETS.md): vertex colour (soil type base colour, occlusion in
 * alpha) times a tileable grain texture mapped triplanar (±12%). Lit, receives shadows.
 */
export class SoilMaterial extends MeshStandardNodeMaterial {
  readonly #grain: DataTexture;

  constructor() {
    super();
    this.#grain = new DataTexture(
      tileableNoise(GRAIN_SIZE, 7, 4, 8),
      GRAIN_SIZE,
      GRAIN_SIZE,
      RedFormat,
    );
    this.#grain.wrapS = RepeatWrapping;
    this.#grain.wrapT = RepeatWrapping;
    this.#grain.minFilter = LinearMipmapLinearFilter;
    this.#grain.magFilter = LinearFilter;
    this.#grain.generateMipmaps = true;
    this.#grain.needsUpdate = true;

    const color = vertexColor();
    const grain = triplanarTexture(texture(this.#grain), null, null, float(GRAIN_SCALE_PER_MM)).r;
    const occlusion = mix(float(MIN_OCCLUSION), float(1), color.a);
    this.colorNode = color.rgb.mul(grain.mul(0.24).add(0.88)).mul(occlusion);
    this.roughness = 0.95;
    this.metalness = 0;
  }

  override dispose(): void {
    this.#grain.dispose();
    super.dispose();
  }
}
