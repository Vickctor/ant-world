import {
  attribute,
  float,
  int,
  ivec2,
  mix,
  smoothstep,
  texture,
  textureLoad,
  triplanarTexture,
  vec3,
  vertexStage,
} from 'three/tsl';
import {
  DataTexture,
  MeshStandardNodeMaterial,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import { createGrainTexture, GRAIN_SCALE_PER_MM } from '../grainTexture';

/** Ambient occlusion never darkens below this, so the black ants stay readable in tunnels. */
const MIN_OCCLUSION = 0.55;
/** Tunnel walls behind the cut face are lighter and warmer (docs/ASSETS.md "Olvashatóság"). */
const WALL_GAIN = 1.3;
const WALL_WARMTH = [0.05, 0.03, 0.012] as const;

/**
 * The nest soil (docs/ASSETS.md "Szelet háló"). The mesher's `soil` attribute holds the
 * material id, the depth behind the cut face and the occlusion; the vertex stage turns them
 * into a colour (palette by id from a one-row texture, lighter tunnel walls, occlusion), the
 * fragment stage adds the tileable grain mapped triplanar (±12%). Lit, receives shadows.
 */
export class SoilMaterial extends MeshStandardNodeMaterial {
  readonly #grain: DataTexture;
  readonly #palette: DataTexture;

  /** `palette`: linear RGB (0–1) per material id. */
  constructor(palette: readonly (readonly [number, number, number])[]) {
    super();
    this.#grain = createGrainTexture();
    // The palette as sRGB-free bytes: linear values ×255; enough steps for flat soil colours.
    const bytes = new Uint8Array(palette.length * 4);
    palette.forEach(([r, g, b], i) => {
      bytes[i * 4] = Math.round(r * 255);
      bytes[i * 4 + 1] = Math.round(g * 255);
      bytes[i * 4 + 2] = Math.round(b * 255);
      bytes[i * 4 + 3] = 255;
    });
    this.#palette = new DataTexture(bytes, palette.length, 1, RGBAFormat, UnsignedByteType);
    this.#palette.minFilter = NearestFilter;
    this.#palette.magFilter = NearestFilter;
    this.#palette.needsUpdate = true;

    const soil = attribute('soil', 'vec4');
    const id = int(soil.x.mul(255).add(0.5));
    const base = textureLoad(this.#palette, ivec2(id, int(0))).rgb;
    const lifted = base.mul(WALL_GAIN).add(vec3(...WALL_WARMTH));
    const wall = mix(base, lifted, smoothstep(0.04, 0.3, soil.y));
    const occlusion = mix(float(MIN_OCCLUSION), float(1), soil.z);
    const color = vertexStage(wall.mul(occlusion));

    const grain = triplanarTexture(texture(this.#grain), null, null, float(GRAIN_SCALE_PER_MM)).r;
    this.colorNode = vec3(color).mul(grain.mul(0.24).add(0.88));
    this.roughness = 0.95;
    this.metalness = 0;
  }

  override dispose(): void {
    this.#grain.dispose();
    this.#palette.dispose();
    super.dispose();
  }
}
