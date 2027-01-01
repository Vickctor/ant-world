import { luminance, max, mix, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import type { DataTexture, Node } from 'three/webgpu';
import { FILM } from './filmLook';
import { fromAbove } from './fromAbove';
import { createMoistureTexture, writeMoisture } from './moistureTexture';

/**
 * Where no ant is in sight the ground keeps this much less of its own colour (M5-02b,
 * ADR-0086: a little more than the MS-04 veil's 0.34)…
 */
const VEIL = 0.16;
/** …and turns this way: paler and dustier, but still warm soil (M9-01b). */
const PALE = [0.5, 0.41, 0.28] as const;
const PALE_SHARE = 0.6;
/** The film's colours are deeper: one pale tone would drown the dark grass, so each pales from its own. */
const FILM_PALE = [1.5, 1.34, 1.05] as const;
/** Over this last stretch the veil turns into that of the forest round it (M7-02c3). */
const SEAM_MM = 300;

/** What pales the colours of what stands at a place on the ground. */
export interface GroundVeil {
  /** `colour` as it is seen at (x, z). */
  over(colour: Node<'vec3'>, x: Node<'float'>, z: Node<'float'>): Node<'vec3'>;
}

/** `colour` under `share` (0 … 1) of the faint veil. */
export function paled(colour: Node<'vec3'>, share: Node<'float'>): Node<'vec3'> {
  const grey = vec3(luminance(colour));
  const pale = FILM ? grey.mul(vec3(...FILM_PALE)) : mix(grey, vec3(...PALE), PALE_SHARE);
  return mix(colour, pale, share.mul(fromAbove).mul(VEIL));
}

/** The ground's squares, 1 in sight … 0 not, never walked or left a while ago, and their version. */
export interface VeilField {
  readonly version: number;
  readonly clear: Float32Array;
}

/**
 * The faint veil over the garden where no ant is in sight (MS-04, ADR-0069; M5-02b): a small, smoothed
 * texture over the patch, which the ground and the grass share. Off the patch its edge goes on; with an `outer` veil round it
 * (the 20 m forest's) it turns into that one towards the edge, so no line shows where they meet.
 */
export class GardenVeil implements GroundVeil {
  readonly #texture: DataTexture;
  readonly #halfMm: number;
  readonly #outer: GroundVeil | null;
  #version = -1;

  /** A garden of `2 × halfMm` in squares of `cellMm`; clear until told otherwise. */
  constructor(halfMm: number, cellMm: number, outer: GroundVeil | null = null) {
    this.#outer = outer;
    const side = Math.ceil((2 * halfMm) / cellMm);
    this.#halfMm = (side * cellMm) / 2;
    this.#texture = createMoistureTexture(side, side, 1);
  }

  /** `colour` as it is seen at garden place (x, z). */
  over(colour: Node<'vec3'>, x: Node<'float'>, z: Node<'float'>): Node<'vec3'> {
    const uv = vec2(x, z)
      .add(this.#halfMm)
      .div(2 * this.#halfMm);
    const inner = paled(colour, texture(this.#texture, uv).r.oneMinus());
    if (!this.#outer) return inner;
    const seam = smoothstep(this.#halfMm - SEAM_MM, this.#halfMm, max(x.abs(), z.abs()));
    return mix(inner, this.#outer.over(colour, x, z), seam);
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
