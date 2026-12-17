import type { WeatherKind } from '@domain/climate/Weather';
import { RainMaterial, type RainShape } from '../gfx/materials/RainMaterial';
import { BufferAttribute, BufferGeometry, Group, LineSegments } from '../gfx/three';

/** The rain over the garden patch (mm): long, fast, pale grey streaks. */
const RAIN: RainShape = {
  heightMm: 360,
  streakMm: 9,
  fallMmPerS: 900,
  slant: 0.08,
  swayMm: 0,
  colour: [0.78, 0.84, 0.9],
  opacity: 1,
};
/** The snow (M4-01b): short white flakes, falling slowly and swaying. */
const SNOW: RainShape = {
  heightMm: 360,
  streakMm: 1.6,
  fallMmPerS: 70,
  slant: 0.05,
  swayMm: 6,
  colour: [0.95, 0.97, 1],
  opacity: 1,
};
const STREAKS = 2_400;
const FLAKES = 3_200;
/** The rain spreads a little past the patch's edge. */
const SPREAD = 1.25;
/** Seconds the rain or the snow takes to set in or to clear. */
const FADE_S = 1.5;
/** Drawn after the ground and the grass. */
const RENDER_ORDER = 8;

/** One falling layer: rain streaks or snowflakes. */
class Fall {
  readonly lines: LineSegments;
  readonly #material: RainMaterial;
  readonly #geometry = new BufferGeometry();
  target = 0;
  #strength = 0;

  constructor(shape: RainShape, count: number, reach: number, salt: number) {
    this.#material = new RainMaterial(shape);
    const drop = new Float32Array(count * 2 * 4);
    for (let k = 0; k < count; k++) {
      const x = (hash01(k, salt + 1) * 2 - 1) * reach;
      const z = (hash01(k, salt + 2) * 2 - 1) * reach;
      const phase = hash01(k, salt + 3);
      for (let end = 0; end < 2; end++) {
        drop.set([x, z, phase, end], (k * 2 + end) * 4);
      }
    }
    this.#geometry.setAttribute('drop', new BufferAttribute(drop, 4));
    // The positions come from the shader; this only gives the draw its count and bounds.
    this.#geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 6), 3));
    this.lines = new LineSegments(this.#geometry, this.#material);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = RENDER_ORDER;
    this.lines.visible = false;
  }

  update(dt: number, seconds: number): void {
    const step = dt / FADE_S;
    this.#strength =
      this.target > this.#strength
        ? Math.min(this.target, this.#strength + step)
        : Math.max(this.target, this.#strength - step);
    this.lines.visible = this.#strength > 0;
    if (!this.lines.visible) return;
    this.#material.time.value = seconds;
    this.#material.strength.value = this.#strength;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}

/**
 * The weather in the garden (M1-09): falling streaks of rain, and snowflakes (M4-01b). They are
 * scattered the same way in every game (a fixed hash), fall in the vertex shader, and fade in
 * and out with the weather; one draw while it rains or snows, none otherwise.
 */
export class WeatherView {
  readonly object = new Group();
  readonly #rain: Fall;
  readonly #snow: Fall;
  #seconds = 0;

  constructor(halfMm: number) {
    this.object.name = 'Weather';
    const reach = halfMm * SPREAD;
    this.#rain = new Fall(RAIN, STREAKS, reach, 0);
    this.#snow = new Fall(SNOW, FLAKES, reach, 10);
    this.object.add(this.#rain.lines, this.#snow.lines);
  }

  setWeather(kind: WeatherKind | null): void {
    this.#rain.target = kind === 'rain' ? 1 : 0;
    this.#snow.target = kind === 'snow' ? 1 : 0;
  }

  /** Per frame: the streaks and flakes fall, and fade towards what the weather is. */
  update(dt: number): void {
    this.#seconds += dt;
    this.#rain.update(dt, this.#seconds);
    this.#snow.update(dt, this.#seconds);
  }

  dispose(): void {
    this.#rain.dispose();
    this.#snow.dispose();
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
