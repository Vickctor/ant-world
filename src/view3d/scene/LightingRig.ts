import { Color, DirectionalLight, Group, HemisphereLight, Vector3 } from '../gfx/three';

export interface LightingOptions {
  /** Shadow map resolution: 2048 high, 1024 medium; 0 disables the shadow (low tier). */
  readonly shadowMapSize: number;
  /** Re-render the shadow map only every n-th frame (medium tier: 2, i.e. 30 Hz). */
  readonly shadowEveryNthFrame: number;
}

/** Where the key light shines: the centre of the view and the area that gets shadows (mm). */
export interface LightingAim {
  readonly target: readonly [number, number, number];
  /** Sun position relative to the target. */
  readonly sunOffset: readonly [number, number, number];
  /** Half extent of the shadowed area around the target. */
  readonly shadowHalfExtentMm: number;
}

/**
 * How the scene is lit now (M1-09, M1-12): the key light's strength and tint, the sky's fill
 * and its sky and ground colours.
 */
export interface LightingMood {
  readonly sun: number;
  readonly sunColor: readonly [number, number, number];
  readonly sky: number;
  readonly skyColor: readonly [number, number, number];
  readonly groundColor: readonly [number, number, number];
}

/** A clear day. */
export const CLEAR_MOOD: LightingMood = {
  sun: 2.6,
  sunColor: [1, 0.95, 0.86],
  sky: 1.1,
  skyColor: [0.75, 0.82, 0.95],
  groundColor: [0.35, 0.27, 0.2],
};
/** Seconds a change of mood takes. */
const MOOD_S = 2;

/**
 * One shadow-casting key light plus a sky/ground fill (docs/ASSETS.md). Each view aims it at
 * its own area: from high above in the garden, about 30° off the viewing direction in the
 * nest slice. The weather (M1-09) and the time of day (M1-12) change its strength and colours,
 * and in the garden the time of day moves it with the sun, or the moon; every change is eased
 * over a couple of seconds.
 */
export class LightingRig {
  readonly object = new Group();
  readonly #sun = new DirectionalLight(new Color(...CLEAR_MOOD.sunColor), CLEAR_MOOD.sun);
  readonly #sky = new HemisphereLight(
    new Color(...CLEAR_MOOD.skyColor),
    new Color(...CLEAR_MOOD.groundColor),
    CLEAR_MOOD.sky,
  );
  readonly #everyNth: number;
  readonly #sunTarget = new Color(...CLEAR_MOOD.sunColor);
  readonly #skyTarget = new Color(...CLEAR_MOOD.skyColor);
  readonly #groundTarget = new Color(...CLEAR_MOOD.groundColor);
  /** The light's place relative to its target, now and where it is going (mm). */
  readonly #offset = new Vector3();
  readonly #offsetTarget = new Vector3();
  readonly #target = new Vector3();
  #distance = 1;
  #mood: LightingMood = CLEAR_MOOD;

  constructor(options: LightingOptions, aim: LightingAim) {
    this.object.name = 'Lighting';
    this.#everyNth = Math.max(1, Math.round(options.shadowEveryNthFrame));
    if (options.shadowMapSize > 0) {
      const shadow = this.#sun.shadow;
      this.#sun.castShadow = true;
      shadow.mapSize.set(options.shadowMapSize, options.shadowMapSize);
      shadow.bias = -0.0005;
      shadow.normalBias = 0.05;
      shadow.autoUpdate = this.#everyNth === 1;
    }
    this.aim(aim);
    this.object.add(this.#sun, this.#sun.target, this.#sky);
  }

  /**
   * Points the key light and its shadow at another area, from the aim's own direction at once;
   * the shadow is redrawn next frame.
   */
  aim(aim: LightingAim): void {
    const [x, y, z] = aim.target;
    const [dx, dy, dz] = aim.sunOffset;
    this.#target.set(x, y, z);
    this.#offset.set(dx, dy, dz);
    this.#offsetTarget.copy(this.#offset);
    this.#distance = this.#offset.length();
    this.#place();
    this.#sun.target.position.copy(this.#target);
    this.#sun.target.updateMatrixWorld();

    const half = aim.shadowHalfExtentMm;
    const distance = this.#distance;
    const camera = this.#sun.shadow.camera;
    camera.left = -half;
    camera.right = half;
    camera.top = half;
    camera.bottom = -half;
    camera.near = Math.max(1, distance - 2 * half);
    camera.far = distance + 2 * half;
    camera.updateProjectionMatrix();
  }

  /**
   * Moves the key light so it shines from `direction` (a unit vector towards it): eased, or at
   * once on entering a view.
   */
  point(direction: readonly [number, number, number], immediate = false): void {
    this.#offsetTarget.set(...direction).setLength(this.#distance);
    if (!immediate) return;
    this.#offset.copy(this.#offsetTarget);
    this.#place();
  }

  /** Eases the light towards `mood` over a couple of seconds. */
  setMood(mood: LightingMood): void {
    this.#mood = mood;
    this.#sunTarget.setRGB(...mood.sunColor);
    this.#skyTarget.setRGB(...mood.skyColor);
    this.#groundTarget.setRGB(...mood.groundColor);
  }

  /** Per frame: eases towards the mood and direction, and decides whether the shadow is redrawn. */
  update(frame: number, dt = 0): void {
    if (this.#everyNth > 1 && frame % this.#everyNth === 0) {
      this.#sun.shadow.needsUpdate = true;
    }
    const k = Math.min(1, dt / MOOD_S);
    if (k <= 0) return;
    this.#sun.intensity += (this.#mood.sun - this.#sun.intensity) * k;
    this.#sky.intensity += (this.#mood.sky - this.#sky.intensity) * k;
    this.#sun.color.lerp(this.#sunTarget, k);
    this.#sky.color.lerp(this.#skyTarget, k);
    this.#sky.groundColor.lerp(this.#groundTarget, k);
    if (this.#offset.distanceToSquared(this.#offsetTarget) > MOVE_EPSILON_MM2) {
      this.#offset.lerp(this.#offsetTarget, k).setLength(this.#distance);
      this.#place();
    }
  }

  #place(): void {
    this.#sun.position.copy(this.#target).add(this.#offset);
    this.#sun.shadow.needsUpdate = true;
  }
}

/** The light stops moving once it is this close to where it is going (mm²). */
const MOVE_EPSILON_MM2 = 0.01;
