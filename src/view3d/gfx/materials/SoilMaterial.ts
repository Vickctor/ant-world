import {
  attribute,
  float,
  int,
  ivec2,
  mix,
  positionLocal,
  smoothstep,
  texture,
  textureLoad,
  triplanarTexture,
  uniform,
  vec2,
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
import { createMoistureTexture, writeMoisture } from '../moistureTexture';

/** Ambient occlusion never darkens below this, so the black ants stay readable in tunnels. */
const MIN_OCCLUSION = 0.55;
/** Tunnel walls behind the cut face are lighter and warmer (docs/ASSETS.md "Olvashatóság"). */
const WALL_GAIN = 1.3;
const WALL_WARMTH = [0.05, 0.03, 0.012] as const;
/** Dry soil is this much lighter, soaked soil this much darker (M1-09). */
const DRY_LIFT = 1.1;
const WET_SHADE = 0.68;
const WET_FROM = 0.2;
const SOAKED = 0.8;
/** Snow on the ground (M4-01b): a white band this thick at the slice's top (mm), and its colour. */
const SNOW_BAND_MM = 4;
const SNOW_COLOUR = [0.9, 0.93, 0.98] as const;

/** Where the nest's moisture field lies: the slice, from its top-left (slice mm). */
export interface SoilWetArea {
  readonly widthMm: number;
  readonly depthMm: number;
  readonly cols: number;
  readonly rows: number;
  readonly start: number;
}

/**
 * The nest soil (docs/ASSETS.md "Szelet háló"). The mesher's `soil` attribute holds the
 * material id, the depth behind the cut face and the occlusion; the vertex stage turns them
 * into a colour (palette by id from a one-row texture, lighter tunnel walls, occlusion), the
 * fragment stage adds the tileable grain mapped triplanar (±12%). Moist soil is darker, dry
 * soil lighter (the nest's moisture field, M1-09). Snow on the garden shows as a thin white band
 * along the top (M4-01b). Lit, receives shadows.
 */
export class SoilMaterial extends MeshStandardNodeMaterial {
  /** How white the ground lies under snow, 0 … 1 (M4-01b). */
  readonly snow = uniform(0);
  readonly #grain: DataTexture;
  readonly #palette: DataTexture;
  readonly #wet: DataTexture;

  /** `palette`: linear RGB (0–1) per material id. */
  constructor(palette: readonly (readonly [number, number, number])[], area: SoilWetArea) {
    super();
    this.#grain = createGrainTexture();
    this.#wet = createMoistureTexture(area.cols, area.rows, area.start);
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
    // Slice mm: x from the left, y up from the bottom; the field's rows go down from the top.
    const uv = vec2(
      positionLocal.x.div(area.widthMm),
      float(area.depthMm).sub(positionLocal.y).div(area.depthMm),
    );
    const wet = smoothstep(float(WET_FROM), float(SOAKED), texture(this.#wet, uv).r);
    const soilColour = vec3(color)
      .mul(grain.mul(0.24).add(0.88))
      .mul(mix(float(DRY_LIFT), float(WET_SHADE), wet));
    const top = smoothstep(
      area.depthMm - SNOW_BAND_MM,
      area.depthMm - SNOW_BAND_MM * 0.6,
      positionLocal.y,
    );
    this.colorNode = mix(soilColour, vec3(...SNOW_COLOUR), this.snow.mul(top));
    this.roughness = 0.95;
    this.metalness = 0;
  }

  /** The nest's moisture, row by row from the top (M1-09). */
  setMoisture(values: Float32Array): void {
    writeMoisture(this.#wet, values);
  }

  override dispose(): void {
    this.#grain.dispose();
    this.#palette.dispose();
    this.#wet.dispose();
    super.dispose();
  }
}
