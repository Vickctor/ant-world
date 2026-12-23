import type { PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';
import type { MutableViewFocus, ViewFocus } from './ViewFocus';

/** Where an ant's eye is (world mm) and which way it looks (radians). Yaw 0 looks along −z. */
export interface AntEyePose {
  readonly x: number;
  /** Only off the ground (in the nest), where nothing else sets the height. */
  readonly y?: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

export const ANT_EYE = {
  heightMm: { from: 0.8, start: 1.8, to: 14 },
  fovDeg: { from: 40, start: 70, to: 100 },
  /** Ants walk 10–16 mm/s; running is 2.5 times that (ADR-0124). */
  walkMmPerS: 13,
  runTimes: 2.5,
  nearMm: 0.25,
  farMm: 16_000,
} as const;
/** It looks at most this far up or down. */
const MAX_PITCH = 1.5;
const PER_WHEEL_STEP = 1.08;
/** The keys slide a rig by this share of the screen's height a second (`CameraKeys`). */
const KEY_SCREENS_PER_S = 0.8;
/** What it looks at is this far ahead (mm). */
const AHEAD_MM = 40;
/** The shadows reach as far as from a camera this far off (mm). */
const SHADOW_DISTANCE_MM = 420;
/** Far enough that the plants neither part nor open for the view (mm). */
const PLANTS_DISTANCE_MM = 1_500;

/**
 * The camera at an ant's eye (M9-01, ADR-0124): a measurement of how the garden and the nest
 * look from there, without a model behind it. In the garden it keeps to the ground; in the
 * nest it flies the way it looks, through anything.
 */
export class AntEyeRig implements CameraRig {
  readonly #groundAt: (x: number, z: number) => number;
  #x = 0;
  #y = 0;
  #z = 0;
  #yaw = 0;
  #pitch = 0;
  #flying = false;
  running = false;
  heightMm: number = ANT_EYE.heightMm.start;
  fovDeg: number = ANT_EYE.fovDeg.start;
  readonly #ahead: MutableViewFocus = { x: 0, y: 0, z: 0, distance: AHEAD_MM };
  readonly #shadow: MutableViewFocus = { x: 0, y: 0, z: 0, distance: SHADOW_DISTANCE_MM };
  readonly #plants: MutableViewFocus = { x: 0, y: 0, z: 0, distance: PLANTS_DISTANCE_MM };

  constructor(groundAt: (x: number, z: number) => number) {
    this.#groundAt = groundAt;
  }

  /** What the lens is sharp on. */
  get focus(): ViewFocus {
    return this.#ahead;
  }

  get shadowFocus(): ViewFocus {
    return this.#shadow;
  }

  get plantsFocus(): ViewFocus {
    return this.#plants;
  }

  place(pose: AntEyePose): void {
    this.#x = pose.x;
    this.#z = pose.z;
    this.#yaw = pose.yaw;
    this.#pitch = clamp(pose.pitch, -MAX_PITCH, MAX_PITCH);
    this.#flying = pose.y !== undefined;
    this.#y = pose.y ?? 0;
  }

  orbit(yawRadians: number, pitchRadians: number): void {
    this.#yaw += yawRadians;
    this.#pitch = clamp(this.#pitch - pitchRadians, -MAX_PITCH, MAX_PITCH);
  }

  /** The keys' slide, as a walk: right is −dx, forward dy. */
  pan(dx: number, dy: number, viewportHeight: number): void {
    const pace = ANT_EYE.walkMmPerS * (this.running ? ANT_EYE.runTimes : 1);
    const mmPerPx = pace / (KEY_SCREENS_PER_S * Math.max(1, viewportHeight));
    const right = -dx * mmPerPx;
    const forward = dy * mmPerPx;
    const sin = Math.sin(this.#yaw);
    const cos = Math.cos(this.#yaw);
    const flat = this.#flying ? Math.cos(this.#pitch) : 1;
    this.#x += right * cos - forward * sin * flat;
    this.#z -= right * sin + forward * cos * flat;
    if (this.#flying) this.#y += forward * Math.sin(this.#pitch);
  }

  /** The wheel lifts the eye, to find the height that looks best. */
  zoom(steps: number): void {
    const { from, to } = ANT_EYE.heightMm;
    this.heightMm = clamp(this.heightMm / PER_WHEEL_STEP ** steps, from, to);
  }

  widen(steps: number): void {
    const { from, to } = ANT_EYE.fovDeg;
    this.fovDeg = clamp(this.fovDeg / PER_WHEEL_STEP ** steps, from, to);
  }

  closeness(): number {
    return 1;
  }

  apply(camera: PerspectiveCamera): void {
    const y = this.#flying ? this.#y : this.#groundAt(this.#x, this.#z) + this.heightMm;
    camera.position.set(this.#x, y, this.#z);
    camera.rotation.set(this.#pitch, this.#yaw, 0, 'YXZ');
    if (camera.fov !== this.fovDeg || camera.near !== ANT_EYE.nearMm) {
      camera.fov = this.fovDeg;
      camera.near = ANT_EYE.nearMm;
      camera.far = ANT_EYE.farMm;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    const flat = Math.cos(this.#pitch) * AHEAD_MM;
    for (const focus of [this.#ahead, this.#shadow, this.#plants]) {
      focus.x = this.#x - Math.sin(this.#yaw) * flat;
      focus.y = y + Math.sin(this.#pitch) * AHEAD_MM;
      focus.z = this.#z - Math.cos(this.#yaw) * flat;
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
