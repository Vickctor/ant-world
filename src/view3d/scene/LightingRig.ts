import type { SkyLight } from '../gfx/realistic/SkyLight';
import { softShadow } from '../gfx/realistic/softShadow';
import { Color, DirectionalLight, Group, HemisphereLight, Vector3 } from '../gfx/three';
import type { ViewFocus } from './ViewFocus';

const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hold');

export interface LightingOptions {
  /** Shadow map resolution; 0 disables the shadow (low tier). */
  readonly shadowMapSize: number;
  /** Re-render the shadow map only every n-th frame (medium tier: 2, i.e. 30 Hz). */
  readonly shadowEveryNthFrame: number;
  /** The photographed light all round (MR-01); without it the plain fill gives all the sky's. */
  readonly sky?: SkyLight;
}

/** Where the key light shines: the centre of the view and the area that gets shadows (mm). */
export interface LightingAim {
  readonly target: readonly [number, number, number];
  /** Sun position relative to the target. */
  readonly sunOffset: readonly [number, number, number];
  /** Half extent of the largest shadowed area around the target. */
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
  /** How evenly the sky's light comes from all sides, 0 … 1 (MR-01). */
  readonly softness?: number;
}

/** A clear day. */
export const CLEAR_MOOD: LightingMood = {
  sun: 2.6,
  sunColor: [1, 0.95, 0.86],
  sky: 1.1,
  skyColor: [0.75, 0.82, 0.95],
  groundColor: [0.35, 0.27, 0.2],
};
/** The photographed light's share of the sky's fill; the plain fill gives the rest. */
const SKY_SHARE = 0.7;
/** The shadowed area's half side over the camera's distance, and its smallest (mm). */
const SHADOW_PER_DISTANCE = 0.62;
const SHADOW_MIN_HALF_MM = 60;
/** The area grows in steps of this, so its shadows do not crawl while the camera zooms. */
const SHADOW_STEP = 1.25;
/** The shadow starts this many of its texels behind what casts it. */
const BIAS_TEXELS = 1;
const NORMAL_BIAS_TEXELS = 0.6;
/** Seconds a change of mood takes. */
const MOOD_S = 2;

/**
 * One shadow-casting key light plus a sky/ground fill (docs/ASSETS.md). Each view aims it at
 * its own area: from high above in the garden, about 30° off the viewing direction in the
 * nest slice. The weather (M1-09) and the time of day (M1-12) change its strength and colours,
 * and in the garden the time of day moves it with the sun, or the moon; every change is eased
 * over a couple of seconds. The shadow map covers what the camera looks at (MR-01): close to
 * the ground its shadows are as sharp as the ants need.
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
  readonly #skyLight: SkyLight | null;
  /** The sky's whole strength now, shared between the plain fill and the photographed light. */
  #skyStrength = CLEAR_MOOD.sky;
  #softness = 0;
  #maxHalf = 1;
  #half = 0;
  readonly #centre = new Vector3();
  readonly #across = new Vector3();
  readonly #along = new Vector3();

  constructor(options: LightingOptions, aim: LightingAim) {
    this.object.name = 'Lighting';
    this.#skyLight = options.sky ?? null;
    this.#shareSky();
    this.#everyNth = Math.max(1, Math.round(options.shadowEveryNthFrame));
    if (options.shadowMapSize > 0) {
      const shadow = this.#sun.shadow;
      this.#sun.castShadow = true;
      Object.assign(shadow, { filterNode: softShadow });
      shadow.mapSize.set(options.shadowMapSize, options.shadowMapSize);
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
    this.#half = 0;
    this.#place();
    this.#sun.shadow.needsUpdate = true;
    this.#maxHalf = aim.shadowHalfExtentMm;
    this.#cover(this.#maxHalf);
  }

  /**
   * Per frame: the shadow covers what the camera looks at, no more than the aim's area. It
   * moves in whole texels of its map, so the edges of still shadows do not shimmer. The map
   * itself waits for its own frame (`update`): until then the old one is right where it was drawn.
   */
  frame(focus: ViewFocus): void {
    const wanted = Math.max(SHADOW_MIN_HALF_MM, focus.distance * SHADOW_PER_DISTANCE);
    const steps = Math.ceil(Math.log(wanted / SHADOW_MIN_HALF_MM) / Math.log(SHADOW_STEP) - 1e-6);
    this.#cover(Math.min(this.#maxHalf, SHADOW_MIN_HALF_MM * SHADOW_STEP ** steps));
    const centre = this.#centre.set(focus.x, focus.y, focus.z);
    const across = this.#across.set(this.#offset.z, 0, -this.#offset.x).normalize();
    const along = this.#along.crossVectors(this.#offset, across).normalize();
    const texel = this.#texel();
    centre.addScaledVector(across, snap(centre.dot(across), texel));
    centre.addScaledVector(along, snap(centre.dot(along), texel));
    if (centre.distanceToSquared(this.#target) <= MOVE_EPSILON_MM2) return;
    this.#target.copy(centre);
    this.#place();
  }

  /** One texel of the shadow map on the ground (mm). */
  #texel(): number {
    return (2 * this.#half) / Math.max(1, this.#sun.shadow.mapSize.x);
  }

  #cover(half: number): void {
    if (half === this.#half) return;
    this.#half = half;
    const { shadow } = this.#sun;
    const camera = shadow.camera;
    camera.left = -half;
    camera.right = half;
    camera.top = half;
    camera.bottom = -half;
    // Tall things beside the area still cast their shadows into it.
    camera.near = 1;
    camera.far = this.#distance + 2 * this.#maxHalf;
    camera.updateProjectionMatrix();
    shadow.bias = (-BIAS_TEXELS * this.#texel()) / (camera.far - camera.near);
    shadow.normalBias = NORMAL_BIAS_TEXELS * this.#texel();
    shadow.needsUpdate = true;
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
    this.#sun.shadow.needsUpdate = true;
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
    const k = Math.min(1, (dt * (HOLD ? 8 : 1)) / MOOD_S);
    if (k <= 0) return;
    this.#sun.intensity += (this.#mood.sun - this.#sun.intensity) * k;
    this.#skyStrength += (this.#mood.sky - this.#skyStrength) * k;
    this.#softness += ((this.#mood.softness ?? 0) - this.#softness) * k;
    this.#sun.color.lerp(this.#sunTarget, k);
    this.#sky.color.lerp(this.#skyTarget, k);
    this.#sky.groundColor.lerp(this.#groundTarget, k);
    this.#shareSky();
    if (this.#offset.distanceToSquared(this.#offsetTarget) > MOVE_EPSILON_MM2) {
      this.#offset.lerp(this.#offsetTarget, k).setLength(this.#distance);
      this.#place();
    }
  }

  #shareSky(): void {
    const light = this.#skyLight;
    this.#sky.intensity = this.#skyStrength * (light ? 1 - SKY_SHARE : 1);
    if (!light) return;
    // An even glow of 1/π all round lights a surface as a plain fill of 1 does.
    light.strength.value = (this.#skyStrength * SKY_SHARE) / Math.PI;
    light.softness.value = this.#softness;
    light.tint.value.copy(this.#sky.color);
  }

  #place(): void {
    this.#sun.position.copy(this.#target).add(this.#offset);
    this.#sun.target.position.copy(this.#target);
    this.#sun.target.updateMatrixWorld();
  }
}

/** The light stops moving once it is this close to where it is going (mm²). */
const MOVE_EPSILON_MM2 = 0.01;

/** How far `at` is from the nearest whole number of `step`s. */
function snap(at: number, step: number): number {
  return Math.round(at / step) * step - at;
}
