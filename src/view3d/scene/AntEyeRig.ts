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
  /**
   * Where the eye is in the standing ant (mm): over her neck. The near plane cuts off the back
   * of her head and its front is not seen from inside, so only her antennae and jaws show.
   */
  upMm: 1.1,
  aheadMm: 0.35,
  /** Behind her (mm): where the first notch of the wheel puts the camera, and the farthest. */
  behindMm: { first: 6, to: 40 },
  /** From behind it looks this much more down (radians). */
  behindTilt: 0.62,
  /** …and sees this share of the angle: a narrower lens. */
  behindFov: 0.6,
  fovDeg: { from: 40, start: 70, to: 100 },
  /** Ants walk 10–16 mm/s; running is 2.5 times that (ADR-0124). */
  walkMmPerS: 13,
  runTimes: 2.5,
  /** At her eye the near plane cuts off her own eyes and the hairs of her head. */
  nearMm: { eye: 0.8, behind: 0.15 },
  farMm: 16_000,
} as const;
/** It looks at most this far up or down. */
const MAX_PITCH = 1.5;
const PER_WHEEL_STEP = 1.08;
/** The keys slide a rig by this share of the screen's height a second (`CameraKeys`). */
const KEY_SCREENS_PER_S = 0.8;
/** The wheel must turn this much (notches) to leave the eye, or to return to it. */
const LEAVE_STEPS = 0.5;
/** How fast the camera follows the wheel (1/s). */
const FOLLOW_PER_S = 9;
/** Nearer than this to its goal (mm) it is there. */
const THERE_MM = 0.01;
/** Behind her by this much (mm) the view is wholly from outside. */
const OUTSIDE_MM = 5;
/** Looking up and down she tips her body with her head at most this much (radians). */
const MAX_NOD = 0.6;
/** The ground's slope is felt this far from her middle (mm). */
const STANCE_MM = 1.5;
/** From behind, the camera stays this far over the ground (mm). */
const CLEAR_MM = 0.6;
/** What it looks at is this far ahead (mm). */
const AHEAD_MM = 40;
/** The shadows reach as far as from a camera this far off (mm). */
const SHADOW_DISTANCE_MM = 420;
/** Far enough that the plants neither part nor open for the view (mm). */
const PLANTS_DISTANCE_MM = 1_500;

/** Where the ant one is stands: her feet's place (world mm) and her turn (radians, order YXZ). */
export interface AntEyeBodyPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

/**
 * The camera at an ant's eye (M9-01, ADR-0124): a measurement of how the garden and the nest
 * look from there; the model knows nothing of the ant. In the garden it keeps to the ground; in the
 * nest it flies the way it looks, through anything. The wheel draws it back behind the ant.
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
  fovDeg: number = ANT_EYE.fovDeg.start;
  /** How far the wheel is turned out (notches); 0: at the eye. */
  #wheel = 0;
  #behindMm = 0;
  /** Set by `apply`. */
  readonly body: AntEyeBodyPose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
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

  /** The wheel draws the camera out behind the ant, and back into her eye. */
  zoom(steps: number): void {
    const { first, to } = ANT_EYE.behindMm;
    const most = LEAVE_STEPS + Math.log(to / first) / Math.log(PER_WHEEL_STEP);
    this.#wheel = clamp(this.#wheel - steps, 0, most);
  }

  /** How far behind the ant the camera is (mm); 0: at her eye. */
  get behindMm(): number {
    return this.#behindMm;
  }

  /** Moves the camera towards where the wheel wants it. */
  advance(dt: number): void {
    const out = this.#wheel - LEAVE_STEPS;
    const goal = out < 0 ? 0 : ANT_EYE.behindMm.first * PER_WHEEL_STEP ** out;
    this.#behindMm += (goal - this.#behindMm) * (1 - Math.exp(-FOLLOW_PER_S * dt));
    if (Math.abs(goal - this.#behindMm) < THERE_MM) this.#behindMm = goal;
  }

  widen(steps: number): void {
    const { from, to } = ANT_EYE.fovDeg;
    this.fovDeg = clamp(this.fovDeg / PER_WHEEL_STEP ** steps, from, to);
  }

  closeness(): number {
    return 1;
  }

  apply(camera: PerspectiveCamera): void {
    const outside = smooth(Math.min(1, this.#behindMm / OUTSIDE_MM));
    const feet = this.#flying ? this.#y - ANT_EYE.upMm : this.#groundAt(this.#x, this.#z);
    this.#stand(feet, outside);
    const pitch = clamp(this.#pitch - ANT_EYE.behindTilt * outside, -MAX_PITCH, MAX_PITCH);
    const sin = Math.sin(this.#yaw);
    const cos = Math.cos(this.#yaw);
    // From her eye, which is ahead of her middle, to behind her middle.
    const ahead = ANT_EYE.aheadMm * (1 - outside) - this.#behindMm * Math.cos(pitch);
    const x = this.#x - sin * ahead;
    const z = this.#z - cos * ahead;
    let y = feet + ANT_EYE.upMm - this.#behindMm * Math.sin(pitch);
    if (!this.#flying) y = Math.max(y, this.#groundAt(x, z) + CLEAR_MM);
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, this.#yaw, 0, 'YXZ');
    this.#setLens(camera, outside);
    camera.updateMatrixWorld();
    const flat = Math.cos(pitch) * AHEAD_MM;
    for (const focus of [this.#ahead, this.#shadow, this.#plants]) {
      focus.x = x - sin * flat;
      focus.y = y + Math.sin(pitch) * AHEAD_MM;
      focus.z = z - cos * flat;
    }
  }

  #setLens(camera: PerspectiveCamera, outside: number): void {
    const { nearMm, farMm, behindFov } = ANT_EYE;
    const fov = this.fovDeg * (1 - (1 - behindFov) * outside);
    const near = outside > 0 ? nearMm.behind : nearMm.eye;
    if (camera.fov === fov && camera.near === near) return;
    camera.fov = fov;
    camera.near = near;
    camera.far = farMm;
    camera.updateProjectionMatrix();
  }

  /**
   * Puts her body on the ground, along its slope. Seen from her eye (`outside` 0) she tips with
   * the look instead, about the eye, so her antennae and jaws stay in the picture.
   */
  #stand(feet: number, outside: number): void {
    const { body } = this;
    const { upMm, aheadMm } = ANT_EYE;
    const sin = Math.sin(this.#yaw);
    const cos = Math.cos(this.#yaw);
    const inside = 1 - outside;
    const nod = clamp(this.#pitch, -MAX_NOD, MAX_NOD) * inside;
    body.pitch = nod + this.#slope(-sin, -cos) * outside;
    body.roll = this.#slope(-cos, sin) * outside;
    body.yaw = this.#yaw;
    // The eye stays where it is while she nods.
    const back = aheadMm * (1 - Math.cos(nod)) + upMm * Math.sin(nod);
    body.x = this.#x - sin * back;
    body.y = feet + upMm * (1 - Math.cos(nod)) - aheadMm * Math.sin(nod);
    body.z = this.#z - cos * back;
  }

  /** The ground's slope under her towards (dx, dz) (radians); none in the nest. */
  #slope(dx: number, dz: number): number {
    if (this.#flying) return 0;
    const sx = dx * STANCE_MM;
    const sz = dz * STANCE_MM;
    const rise =
      this.#groundAt(this.#x + sx, this.#z + sz) - this.#groundAt(this.#x - sx, this.#z - sz);
    return Math.atan(rise / (2 * STANCE_MM));
  }
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
