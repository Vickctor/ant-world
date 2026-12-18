import { luminance, mix, texture, vec2, vec3 } from 'three/tsl';
import type { DataTexture, Node } from 'three/webgpu';
import { createMoistureTexture, writeMoisture } from './moistureTexture';

/**
 * Where no ant is in sight the ground keeps this much less of its own colour (M5-02b,
 * ADR-0086: a little more than the MS-04 veil's 0.34)…
 */
const VEIL = 0.45;
/** …and turns this way: paler and a little greyer, so the terrain still shows through. */
const PALE = [0.6, 0.57, 0.47] as const;
const PALE_SHARE = 0.6;

/** The ground's squares, 1 in sight … 0 not, never walked or left a while ago, and their version. */
export interface VeilField {
  readonly version: number;
  readonly clear: Float32Array;
}

/**
 * The faint veil over the garden where no ant is in sight (MS-04, ADR-0069; M5-02b): a small, smoothed
 * texture over the patch, which the ground and the grass share. Off the patch its edge goes on.
 */
export class GardenVeil {
  readonly #texture: DataTexture;
  readonly #halfMm: number;
  #version = -1;

  /** A garden of `2 × halfMm` in squares of `cellMm`; clear until told otherwise. */
  constructor(halfMm: number, cellMm: number) {
    const side = Math.ceil((2 * halfMm) / cellMm);
    this.#halfMm = (side * cellMm) / 2;
    this.#texture = createMoistureTexture(side, side, 1);
  }

  /** `colour` as it is seen at garden place (x, z). */
  over(colour: Node<'vec3'>, x: Node<'float'>, z: Node<'float'>): Node<'vec3'> {
    const uv = vec2(x, z)
      .add(this.#halfMm)
      .div(2 * this.#halfMm);
    const veiled = texture(this.#texture, uv).r.oneMinus().mul(VEIL);
    const grey = vec3(luminance(colour));
    return mix(colour, mix(grey, vec3(...PALE), PALE_SHARE), veiled);
  }

  /** Takes over the squares when their version changed. */
  sync(field: VeilField | null): void {
    if (!field || field.version === this.#version) return;
    this.#version = field.version;
    writeMoisture(this.#texture, field.clear);
  }

  dispose(): void {
    this.#texture.dispose();
  }
}
