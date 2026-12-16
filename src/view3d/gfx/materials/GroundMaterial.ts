import {
  float,
  mix,
  positionWorld,
  smoothstep,
  texture,
  triplanarTexture,
  vec2,
  vertexColor,
} from 'three/tsl';
import { type DataTexture, MeshStandardNodeMaterial } from 'three/webgpu';
import type { GardenVeil } from '../GardenVeil';
import { createGrainTexture, GRAIN_SCALE_PER_MM } from '../grainTexture';
import { createMoistureTexture, writeMoisture } from '../moistureTexture';

/** Ambient occlusion never darkens below this. */
const MIN_OCCLUSION = 0.55;
/** Ground this moist starts to look wet, and this moist looks soaked (M1-09). */
const WET_FROM = 0.45;
const SOAKED = 0.9;
/** Soaked ground is this much darker, and this smooth. */
const WET_SHADE = 0.6;
const WET_ROUGHNESS = 0.45;
const DRY_ROUGHNESS = 0.95;

/** Where the ground's moisture field lies (mm): a square from (−half, −half). */
export interface GroundWetArea {
  readonly halfMm: number;
  readonly cols: number;
  readonly rows: number;
  /** The moisture of a new garden. */
  readonly start: number;
}

/**
 * The garden ground (docs/ASSETS.md "Kert, talaj, fények"): vertex colour (ground colour,
 * occlusion in alpha) times the tileable soil grain mapped triplanar (±12%). Wet ground (the
 * moisture field, M1-09) is darker and smoother; where no ant walked lately `veil` pales it (MS-04). Lit, receives shadows.
 */
export class GroundMaterial extends MeshStandardNodeMaterial {
  readonly #grain: DataTexture;
  readonly #wet: DataTexture;

  constructor(area: GroundWetArea, veil: GardenVeil | null = null) {
    super();
    this.#grain = createGrainTexture();
    this.#wet = createMoistureTexture(area.cols, area.rows, area.start);
    const color = vertexColor();
    const grain = triplanarTexture(texture(this.#grain), null, null, float(GRAIN_SCALE_PER_MM)).r;
    const occlusion = mix(float(MIN_OCCLUSION), float(1), color.a);
    const uv = vec2(positionWorld.x, positionWorld.z)
      .add(area.halfMm)
      .div(2 * area.halfMm);
    const wet = smoothstep(float(WET_FROM), float(SOAKED), texture(this.#wet, uv).r);
    const ground = color.rgb
      .mul(grain.mul(0.24).add(0.88))
      .mul(occlusion)
      .mul(mix(float(1), float(WET_SHADE), wet));
    this.colorNode = veil ? veil.over(ground, positionWorld.x, positionWorld.z) : ground;
    this.roughnessNode = mix(float(DRY_ROUGHNESS), float(WET_ROUGHNESS), wet);
    this.metalness = 0;
  }

  /** The ground's moisture, row by row (M1-09). */
  setMoisture(values: Float32Array): void {
    writeMoisture(this.#wet, values);
  }

  override dispose(): void {
    this.#grain.dispose();
    this.#wet.dispose();
    super.dispose();
  }
}
