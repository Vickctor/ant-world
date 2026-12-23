import { mix, texture, vec2 } from 'three/tsl';
import type { DataTexture, Node } from 'three/webgpu';
import { fromAbove } from './fromAbove';
import { type GroundVeil, paled } from './GardenVeil';
import { createMoistureTexture } from './moistureTexture';

/** Never walked: this much of the colours is left (ADR-0095's dark veil), more at an ant's eye. */
const DARK = 0.36;
const DARK_AT_EYE = 0.75;
/** How long a region takes to come clear or to go back under the veil (s). */
const EASE_S = 1.6;
const CHANNELS = 4;

/** What the veil shows of each region, 0 … 1. */
export interface ForestVeilField {
  /** 0 in the dark, 1 where an ant has been. */
  readonly lit: Float32Array;
  /** How much of the faint veil lies on it. */
  readonly faint: Float32Array;
}

/**
 * The veil over the 20 m forest by its regions (M7-02c3, ADR-0090): dark where no ant has
 * been, the garden's faint veil where one was a while ago, clear where they are now. One
 * small smoothed texture (red: lit, green: faint), so the veil's edges are soft; a region
 * that changes eases over.
 */
export class ForestVeil implements GroundVeil {
  readonly #texture: DataTexture;
  readonly #halfMm: number;
  /** Two by region, lit then faint: as shown, and where they are going. */
  readonly #shown: Float32Array;
  readonly #target: Float32Array;
  #begun = false;
  #easing = false;

  /** A forest of `2 × halfMm` in `side × side` regions, all of it unseen. */
  constructor(halfMm: number, side: number) {
    this.#halfMm = halfMm;
    this.#texture = createMoistureTexture(side, side, 0);
    this.#shown = new Float32Array(side * side * 2);
    this.#target = new Float32Array(side * side * 2);
  }

  over(colour: Node<'vec3'>, x: Node<'float'>, z: Node<'float'>): Node<'vec3'> {
    const uv = vec2(x, z)
      .add(this.#halfMm)
      .div(2 * this.#halfMm);
    const seen = texture(this.#texture, uv);
    return paled(colour, seen.g).mul(mix(mix(DARK_AT_EYE, DARK, fromAbove), 1, seen.r));
  }

  /** The regions as they are now; the first ones show at once. */
  set({ lit, faint }: ForestVeilField): void {
    for (let k = 0; k < lit.length; k++) {
      this.#target[k * 2] = lit[k] ?? 0;
      this.#target[k * 2 + 1] = faint[k] ?? 0;
    }
    this.#easing = true;
    if (this.#begun) return;
    this.#begun = true;
    this.update(EASE_S);
  }

  /** Once per frame: `dt` seconds nearer to where the regions are going. */
  update(dt: number): void {
    if (!this.#easing) return;
    const step = dt / EASE_S;
    const bytes = this.#texture.image.data as Uint8Array;
    let moving = false;
    for (let k = 0; k < this.#shown.length; k++) {
      const to = this.#target[k] ?? 0;
      const at = this.#shown[k] ?? 0;
      const next = at < to ? Math.min(to, at + step) : Math.max(to, at - step);
      this.#shown[k] = next;
      bytes[(k >> 1) * CHANNELS + (k & 1)] = Math.round(next * 255);
      if (next !== to) moving = true;
    }
    this.#texture.needsUpdate = true;
    this.#easing = moving;
  }

  dispose(): void {
    this.#texture.dispose();
  }
}
