import { float, mix, texture, triplanarTexture, vertexColor } from 'three/tsl';
import { type DataTexture, MeshStandardNodeMaterial } from 'three/webgpu';
import { createGrainTexture, GRAIN_SCALE_PER_MM } from '../grainTexture';

/** Ambient occlusion never darkens below this. */
const MIN_OCCLUSION = 0.55;

/**
 * The garden ground (docs/ASSETS.md "Kert, talaj, fények"): vertex colour (ground colour,
 * occlusion in alpha) times the tileable soil grain mapped triplanar (±12%). Lit, receives
 * shadows.
 */
export class GroundMaterial extends MeshStandardNodeMaterial {
  readonly #grain: DataTexture;

  constructor() {
    super();
    this.#grain = createGrainTexture();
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
