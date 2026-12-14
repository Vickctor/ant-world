import type { WeatherKind } from '@domain/climate/Weather';
import { RainMaterial, type RainShape } from '../gfx/materials/RainMaterial';
import { BufferAttribute, BufferGeometry, Group, LineSegments } from '../gfx/three';

/** The rain over the garden patch (mm). */
const RAIN: RainShape = { heightMm: 360, streakMm: 9, fallMmPerS: 900, slant: 0.08 };
const STREAKS = 2_400;
/** The rain spreads a little past the patch's edge. */
const SPREAD = 1.25;
/** Seconds the rain takes to set in or to clear. */
const FADE_S = 1.5;
/** Drawn after the ground and the grass. */
const RENDER_ORDER = 8;

/**
 * The weather in the garden (M1-09): falling streaks of rain. The streaks are scattered the
 * same way in every game (a fixed hash), fall in the vertex shader, and fade in and out with
 * the rain; one draw while it rains, none otherwise.
 */
export class WeatherView {
  readonly object = new Group();
  readonly #material = new RainMaterial(RAIN);
  readonly #geometry = new BufferGeometry();
  readonly #lines: LineSegments;
  #target = 0;
  #strength = 0;
  #seconds = 0;

  constructor(halfMm: number) {
    this.object.name = 'Weather';
    const drop = new Float32Array(STREAKS * 2 * 4);
    const reach = halfMm * SPREAD;
    for (let k = 0; k < STREAKS; k++) {
      const x = (hash01(k, 1) * 2 - 1) * reach;
      const z = (hash01(k, 2) * 2 - 1) * reach;
      const phase = hash01(k, 3);
      for (let end = 0; end < 2; end++) {
        drop.set([x, z, phase, end], (k * 2 + end) * 4);
      }
    }
    this.#geometry.setAttribute('drop', new BufferAttribute(drop, 4));
    // The positions come from the shader; this only gives the draw its count and bounds.
    this.#geometry.setAttribute('position', new BufferAttribute(new Float32Array(STREAKS * 6), 3));
    this.#lines = new LineSegments(this.#geometry, this.#material);
    this.#lines.frustumCulled = false;
    this.#lines.renderOrder = RENDER_ORDER;
    this.#lines.visible = false;
    this.object.add(this.#lines);
  }

  setWeather(kind: WeatherKind | null): void {
    this.#target = kind === 'rain' ? 1 : 0;
  }

  /** Per frame: the streaks fall, and the rain fades towards what the weather is. */
  update(dt: number): void {
    const step = dt / FADE_S;
    this.#strength =
      this.#target > this.#strength
        ? Math.min(this.#target, this.#strength + step)
        : Math.max(this.#target, this.#strength - step);
    this.#lines.visible = this.#strength > 0;
    if (!this.#lines.visible) return;
    this.#seconds += dt;
    this.#material.time.value = this.#seconds;
    this.#material.strength.value = this.#strength;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}

/** A fixed pseudo-random number in [0, 1) for streak `k`'s `salt`-th value. */
function hash01(k: number, salt: number): number {
  let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 13;
  return (h >>> 0) / 4_294_967_296;
}
