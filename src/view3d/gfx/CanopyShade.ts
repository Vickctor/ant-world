import { max, sin, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Node,
  RedFormat,
  RepeatWrapping,
} from 'three/webgpu';
import type { GroundVeil } from './GardenVeil';
import { createMoistureTexture, writeMoisture } from './moistureTexture';
import { tileableNoise } from './tileableNoise';

const COVER_SIDE = 128;
const LEAVES_SIZE = 128;
/** The leaves' pattern repeats after this much ground (mm), its finer layer after less. */
const LEAVES_MM = 1_300;
const TWIGS_MM = 470;
/** How far the shadows of the leaves sway (mm). */
const SWAY_MM = 16;
/** The clouds' shadows (MV-03): their size (mm), their drift (mm/s), how dark they are. */
const CLOUDS_MM = 5_600;
const DRIFT = [34, 21] as const;
const CLOUD_DARK = 0.42;

/** A crown over the ground: its middle and its reach (mm). */
export interface Crown {
  readonly x: number;
  readonly z: number;
  readonly reachMm: number;
}

/**
 * The light under the big trees (M7-03a, ADR-0108): their crowns stand far above the picture, so
 * only their shadow is drawn, patches of shade with sun between them, swaying a little. It lies
 * on the ground and the grass, under whatever veil is over them.
 */
export class CanopyShade {
  readonly #cover: DataTexture;
  readonly #leaves: DataTexture;
  readonly #halfMm: number;
  readonly #shade: number;
  readonly #time = uniform(0);
  readonly #strength = uniform(0);
  readonly #clouds = uniform(0);

  /** Crowns over a ground of `2 × halfMm`; `shade`: how much light the leaves take, 0 … 1. */
  constructor(halfMm: number, crowns: readonly Crown[], shade: number) {
    this.#halfMm = halfMm;
    this.#shade = shade;
    this.#cover = createMoistureTexture(COVER_SIDE, COVER_SIDE, 0);
    writeMoisture(this.#cover, crownCover(crowns, halfMm, COVER_SIDE));
    this.#leaves = leavesTexture();
  }

  /** `veil` over the ground as the leaves shade it. */
  under(veil: GroundVeil): GroundVeil {
    return { over: (colour, x, z) => veil.over(colour.mul(this.light(x, z)), x, z) };
  }

  /**
   * Seconds the leaves have swayed; `strength` 0 … 1: how sharp the sun's shadows are now;
   * `clouds` 0 … 1: how much of them goes by under the sun.
   */
  set(seconds: number, strength: number, clouds = 0): void {
    this.#clouds.value = clouds;
    this.#time.value = seconds;
    this.#strength.value = strength;
  }

  dispose(): void {
    this.#cover.dispose();
    this.#leaves.dispose();
  }

  /** How much of the sun comes through at (x, z), 0 … 1. */
  light(x: Node<'float'>, z: Node<'float'>): Node<'float'> {
    const at = vec2(x, z);
    const cover = texture(this.#cover, at.add(this.#halfMm).div(2 * this.#halfMm)).r;
    const t = this.#time;
    const sway = vec2(sin(t.mul(0.61)), sin(t.mul(0.43).add(1.7))).mul(SWAY_MM);
    const leaves = texture(this.#leaves, at.add(sway).div(LEAVES_MM)).r;
    const twigs = texture(this.#leaves, at.sub(sway.mul(1.4)).div(TWIGS_MM)).r;
    const dark = smoothstep(0.44, 0.58, leaves.mul(0.6).add(twigs.mul(0.4)));
    const over = at.sub(vec2(...DRIFT).mul(t)).div(CLOUDS_MM);
    const cloud = smoothstep(0.47, 0.62, texture(this.#leaves, over).r)
      .mul(this.#clouds)
      .mul(CLOUD_DARK);
    const crown = dark.mul(cover).mul(this.#shade);
    return max(crown, cloud).mul(this.#strength).oneMinus();
  }
}

/** How much of the sky the crowns take over each square of the ground, 0 … 1, row by row. */
export function crownCover(crowns: readonly Crown[], halfMm: number, side: number): Float32Array {
  const out = new Float32Array(side * side);
  const cell = (2 * halfMm) / side;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const x = (i + 0.5) * cell - halfMm;
      const z = (j + 0.5) * cell - halfMm;
      let cover = 0;
      for (const crown of crowns) {
        const far = Math.hypot(crown.x - x, crown.z - z) / crown.reachMm;
        cover = Math.max(cover, 1 - far * far);
      }
      out[j * side + i] = cover * (2 - cover);
    }
  }
  return out;
}

function leavesTexture(): DataTexture {
  const noise = tileableNoise(LEAVES_SIZE, 41, 3, 6);
  const leaves = new DataTexture(noise, LEAVES_SIZE, LEAVES_SIZE, RedFormat);
  leaves.wrapS = RepeatWrapping;
  leaves.wrapT = RepeatWrapping;
  leaves.minFilter = LinearMipmapLinearFilter;
  leaves.magFilter = LinearFilter;
  leaves.generateMipmaps = true;
  leaves.needsUpdate = true;
  return leaves;
}
