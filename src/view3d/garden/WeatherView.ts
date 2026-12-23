import type { WeatherInfo } from '@application/weatherInfo';
import type { WeatherKind } from '@domain/climate/Weather';
import { RainMaterial, type RainShape } from '../gfx/materials/RainMaterial';
import { SplashMaterial } from '../gfx/materials/SplashMaterial';
import { WaterMaterial } from '../gfx/materials/WaterMaterial';
import { BufferAttribute, BufferGeometry, Group, Mesh } from '../gfx/three';

/** The rain over the garden patch (mm): long, fast, thin streaks one can see through. */
const RAIN: RainShape = {
  heightMm: 360,
  streakMm: 13,
  widthMm: 0.32,
  fallMmPerS: 1_100,
  slant: 0.08,
  swayMm: 0,
  colour: [0.72, 0.78, 0.84],
  opacity: 0.34,
  clearMm: 45,
};
/** The snow (M4-01b): small soft flakes, falling slowly and swaying. */
const SNOW: RainShape = {
  heightMm: 360,
  streakMm: 1.5,
  widthMm: 1.5,
  fallMmPerS: 70,
  slant: 0.05,
  swayMm: 6,
  colour: [0.92, 0.95, 1],
  opacity: 0.85,
  clearMm: 45,
};
const STREAKS = 2_400;
const FLAKES = 3_200;
/** Places the rain's drops hit, and how high over the ground their rings lie (mm). */
const SPLASHES = 1_400;
const SPLASH_LIFT_MM = 0.35;
/** The rain spreads a little past the patch's edge. */
const SPREAD = 1.25;
/** A cloudburst's rain against an ordinary one (M5-03a). */
const CLOUDBURST = 2;
/** Seconds the rain or the snow takes to set in or to clear. */
const FADE_S = 1.5;
/** Drawn after the ground and the grass. */
const RENDER_ORDER = 8;
/** The drops never go quite dark at night: some light always finds them. */
const LEAST_LIGHT = 0.12;

type FallingMaterial = Pick<RainMaterial, 'time' | 'strength' | 'light'> &
  (RainMaterial | SplashMaterial);

/** One falling layer: rain streaks, snowflakes, or the rings on the ground. */
class Fall {
  readonly mesh: Mesh;
  readonly #material: FallingMaterial;
  target = 0;
  strength = 0;

  constructor(geometry: BufferGeometry, material: FallingMaterial) {
    this.#material = material;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = RENDER_ORDER;
    this.mesh.visible = false;
  }

  update(dt: number, seconds: number): void {
    const step = dt / FADE_S;
    this.strength =
      this.target > this.strength
        ? Math.min(this.target, this.strength + step)
        : Math.max(this.target, this.strength - step);
    this.mesh.visible = this.strength > 0;
    if (!this.mesh.visible) return;
    this.#material.time.value = seconds;
    this.#material.strength.value = this.strength;
  }

  setLight(brightness: number): void {
    this.#material.light.value = Math.max(LEAST_LIGHT, brightness);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.#material.dispose();
  }
}

/**
 * The weather in the garden (M1-09): falling streaks of rain with their rings on the ground
 * (MR-06), and snowflakes (M4-01b). They are scattered the same way in every game (a fixed
 * hash), move in the vertex shader, and fade in and out with the weather; two draws while it
 * rains, one while it snows, none otherwise.
 */
export class WeatherView {
  readonly object = new Group();
  /** For the drops and the puddles the rain leaves (`FoodView`). */
  readonly water = new WaterMaterial();
  readonly #rain: Fall;
  readonly #rings: Fall;
  readonly #snow: Fall;
  #seconds = 0;

  constructor(halfMm: number, heightAt: (x: number, z: number) => number = () => 0) {
    this.object.name = 'Weather';
    const reach = halfMm * SPREAD;
    this.#rain = new Fall(falling(STREAKS, reach, 0), new RainMaterial(RAIN));
    this.#snow = new Fall(falling(FLAKES, reach, 10), new RainMaterial(SNOW));
    this.#rings = new Fall(splashing(SPLASHES, halfMm, heightAt), new SplashMaterial());
    this.object.add(this.#rain.mesh, this.#rings.mesh, this.#snow.mesh);
  }

  /** `burst`: a cloudburst, whose rain is twice as thick. */
  setWeather(kind: WeatherKind | null, burst = false): void {
    const rain = burst ? CLOUDBURST : 1;
    this.#rain.target = kind === 'rain' ? rain : 0;
    this.#rings.target = Math.min(1, this.#rain.target);
    this.#snow.target = kind === 'snow' ? 1 : 0;
  }

  /** The day's brightness, 1 by day: the drops shine only by it. */
  setLight(brightness: number): void {
    this.#rain.setLight(brightness);
    this.#rings.setLight(brightness);
    this.#snow.setLight(brightness);
  }

  /** Per frame: the streaks and flakes fall, and fade towards what the weather is. */
  update(dt: number): void {
    this.#seconds += dt;
    this.#rain.update(dt, this.#seconds);
    this.#rings.update(dt, this.#seconds);
    this.#snow.update(dt, this.#seconds);
    this.water.time.value = this.#seconds;
    this.water.rain.value = this.#rain.strength;
  }

  dispose(): void {
    this.#rain.dispose();
    this.#rings.dispose();
    this.#snow.dispose();
    this.water.dispose();
  }
}

/** `count` strips scattered over the patch and over their fall (`RainMaterial`). */
function falling(count: number, reach: number, salt: number): BufferGeometry {
  const corners = [-1, 0, 1, 0, 1, 1, -1, 1];
  return squares(count, 'drop', 3, corners, (k, out) => {
    out[0] = (hash01(k, salt + 1) * 2 - 1) * reach;
    out[1] = (hash01(k, salt + 2) * 2 - 1) * reach;
    out[2] = hash01(k, salt + 3);
  });
}

/** `count` flat squares lying on the ground (`SplashMaterial`), facing up. */
function splashing(
  count: number,
  reach: number,
  heightAt: (x: number, z: number) => number,
): BufferGeometry {
  const corners = [-1, 1, 1, 1, 1, -1, -1, -1];
  return squares(count, 'spot', 4, corners, (k, out) => {
    const x = (hash01(k, 21) * 2 - 1) * reach;
    const z = (hash01(k, 22) * 2 - 1) * reach;
    out[0] = x;
    out[1] = heightAt(x, z) + SPLASH_LIFT_MM;
    out[2] = z;
    out[3] = hash01(k, 23);
  });
}

/** `count` squares of two triangles; all four corners of one carry what `write` gives it. */
function squares(
  count: number,
  name: string,
  size: number,
  corners: readonly number[],
  write: (k: number, out: Float32Array) => void,
): BufferGeometry {
  const own = new Float32Array(count * 4 * size);
  const corner = new Float32Array(count * 8);
  const index = new Uint32Array(count * 6);
  const one = new Float32Array(size);
  for (let k = 0; k < count; k++) {
    write(k, one);
    for (let c = 0; c < 4; c++) own.set(one, (k * 4 + c) * size);
    corner.set(corners, k * 8);
    index.set(
      [0, 1, 2, 0, 2, 3].map((at) => k * 4 + at),
      k * 6,
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(name, new BufferAttribute(own, size));
  geometry.setAttribute('corner', new BufferAttribute(corner, 2));
  // The places come from the shader; this only gives the draw its count.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 12), 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** A fixed pseudo-random number in [0, 1) for streak `k`'s `salt`-th value. */
function hash01(k: number, salt: number): number {
  let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 13;
  return (h >>> 0) / 4_294_967_296;
}

/** Whether a cloudburst pours now (M5-03a). */
export function pours(weather: WeatherInfo | null): boolean {
  return Boolean(weather?.storm && weather.worldMs >= weather.storm.fromMs);
}
