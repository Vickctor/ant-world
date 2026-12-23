import { Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from '../gfx/three';
import type { CameraRig } from './CameraRig';
import type { MutableViewFocus, ViewFocus } from './ViewFocus';

/** Where an ant's eye is put (world mm) and which way it looks (radians). Yaw 0 looks along −z. */
export interface AntEyePose {
  readonly x: number;
  /** Only off the ground (in the nest), where nothing else sets the height. */
  readonly y?: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

export const ANT_EYE = {
  /** Where the eye is in the standing ant (mm): over her neck. */
  upMm: 1.2,
  aheadMm: 0.35,
  /** Behind her (mm): where the first notch of the wheel puts the camera, and the farthest. */
  behindMm: { first: 6, to: 40 },
  /** From behind it looks this much more down (radians). */
  behindTilt: 0.62,
  /** …and sees this share of the angle: a narrower lens. */
  behindFov: 0.6,
  fovDeg: { from: 40, start: 70, to: 100 },
  nearMm: 0.15,
  farMm: 16_000,
} as const;
/** It looks at most this far up or down. */
const MAX_PITCH = 1.5;
const PER_WHEEL_STEP = 1.08;
/** The wheel must turn this much (notches) to leave the eye, or to return to it. */
const LEAVE_STEPS = 0.5;
/** How fast the camera follows the wheel, her place, and the turn of the ground (1/s). */
const FOLLOW_PER_S = { wheel: 9, place: 30, up: 9, tug: 6 } as const;
/** How far a struggling insect jerks her head (mm). */
const TUG_MM = 0.16;
/** Farther than this in a frame (mm) she was put there. */
const JUMP_MM = 12;
/** Nearer than this to its goal (mm) it is there. */
const THERE_MM = 0.01;
/** Behind her by this much (mm) the view is wholly from outside. */
const OUTSIDE_MM = 5;
/** The ground's slope is felt this far from her middle (mm). */
const STANCE_MM = 1.5;
/** From behind, the camera stays this far over the ground (mm). */
const CLEAR_MM = 0.6;
/** In the nest it stays this far from a wall, felt for in steps of so much (mm). */
const WALL_MM = 0.7;
const FEEL_MM = 0.4;
/** Past a narrow place it goes back out this much a frame (mm). */
const ROOM_BACK_MM = 0.25;
/** What it looks at is this far ahead (mm). */
const AHEAD_MM = 40;
/** The shadows reach as far as from a camera this far off (mm). */
const SHADOW_DISTANCE_MM = 420;
/** Far enough that the plants neither part nor open for the view (mm). */
const PLANTS_DISTANCE_MM = 1_500;
/**
 * On rolling ground her head keeps nearly level: it takes on this share of the slope, all of it
 * on a stalk or a wall (`steep`, the cosines between which it changes).
 */
const HEAD = { share: 0.35, steep: [0.92, 0.45] } as const;

const UP = new Vector3(0, 1, 0);
const LEVEL = new Quaternion();

/** Where the ant one is stands: her feet's place (world mm) and her turn, her head along +z. */
export interface AntEyeBodyPose {
  readonly at: Vector3;
  readonly turn: Quaternion;
}

/**
 * The camera at an ant's eye (M9-01, M9-02, ADR-0124): it goes where the model walks her, on the
 * ground, up a stalk or along a wall, and looks where the player looks at once. The wheel draws
 * it back behind the ant.
 */
export class AntEyeRig implements CameraRig {
  readonly #groundAt: (x: number, z: number) => number;
  readonly #inSoil: (x: number, y: number, z: number) => boolean;
  /** Her feet; her up; and what `yaw` turns from, square to her up. */
  readonly #feet = new Vector3();
  readonly #up = new Vector3(0, 1, 0);
  readonly #north = new Vector3(0, 0, -1);
  /** The same of her head, which keeps more level; and where it looks. */
  readonly #headUp = new Vector3();
  readonly #ahead = new Vector3();
  readonly #look = new Vector3();
  readonly #right = new Vector3();
  readonly #v = new Vector3();
  /** Only for `follow`: `#right` must stay what `bearingOf` measures by. */
  readonly #w = new Vector3();
  readonly #q = new Quaternion();
  readonly #m = new Matrix4();
  #yaw = 0;
  #pitch = 0;
  /** In the nest nothing tells the ground below the camera. */
  #overGround = true;
  /** Where the frames she is followed by are measured from (world mm): the nest has its own. */
  readonly origin = new Vector3();
  /** How far behind her the walls leave room (mm). */
  #roomMm: number = ANT_EYE.behindMm.to;
  fovDeg: number = ANT_EYE.fovDeg.start;
  /** How far the wheel is turned out (notches); 0: at the eye. */
  #wheel = 0;
  #behindMm = 0;
  /** What she holds in her jaws struggles (M9-06). */
  tugged = false;
  #tug = 0;
  #tugS = 0;
  readonly #lookAngles = { yaw: 0, pitch: 0 };
  /** Set by `apply`. */
  readonly body: AntEyeBodyPose = { at: new Vector3(), turn: new Quaternion() };
  readonly #sharp: MutableViewFocus = { x: 0, y: 0, z: 0, distance: AHEAD_MM };
  readonly #shadow: MutableViewFocus = { x: 0, y: 0, z: 0, distance: SHADOW_DISTANCE_MM };
  readonly #plants: MutableViewFocus = { x: 0, y: 0, z: 0, distance: PLANTS_DISTANCE_MM };

  /** `inSoil`: whether (x, y, z) lies in the nest's soil (world mm). */
  constructor(
    groundAt: (x: number, z: number) => number,
    inSoil: (x: number, y: number, z: number) => boolean = () => false,
  ) {
    this.#groundAt = groundAt;
    this.#inSoil = inSoil;
  }

  /** What the lens is sharp on. */
  get focus(): ViewFocus {
    return this.#sharp;
  }

  get shadowFocus(): ViewFocus {
    return this.#shadow;
  }

  get plantsFocus(): ViewFocus {
    return this.#plants;
  }

  /** Puts the eye at a place of its own (the debug panel's spots). */
  place(pose: AntEyePose): void {
    this.#overGround = pose.y === undefined;
    this.#feet.set(pose.x, (pose.y ?? 0) - ANT_EYE.upMm, pose.z);
    this.#up.copy(UP);
    if (this.#overGround) {
      this.#feet.y = this.#groundAt(pose.x, pose.z);
      this.#up.set(-this.#rise(1, 0), 1, -this.#rise(0, 1)).normalize();
    }
    this.#north.set(0, 0, -1);
    this.#turnTo(UP, this.#up, this.#north);
    this.look(pose.yaw, pose.pitch);
  }

  look(yaw: number, pitch: number): void {
    this.#yaw = yaw;
    this.#pitch = clamp(pitch, -MAX_PITCH, MAX_PITCH);
  }

  /**
   * Goes with her: her last two frames (position, up, north), `blend` of the way between them.
   * `overGround`: the ground lies below the camera (not in the nest).
   */
  follow(
    before: Float32Array,
    now: Float32Array,
    blend: number,
    dt: number,
    overGround: boolean,
  ): void {
    this.#overGround = overGround;
    const at = this.#v.fromArray(before).lerp(this.#w.fromArray(now), blend).add(this.origin);
    const far = at.distanceTo(this.#feet) > JUMP_MM;
    this.#feet.lerp(at, far ? 1 : ease(FOLLOW_PER_S.place, dt));
    const up = this.#v.fromArray(before, 3).lerp(this.#w.fromArray(now, 3), blend).normalize();
    this.#up.lerp(up, far ? 1 : ease(FOLLOW_PER_S.up, dt)).normalize();
    this.#north.fromArray(now, 6);
    this.#turnTo(this.#w.fromArray(now, 3), this.#up, this.#north);
  }

  orbit(yawRadians: number, pitchRadians: number): void {
    this.look(this.#yaw + yawRadians, this.#pitch - pitchRadians);
  }

  /** She walks by the keys (`AntRide`), not by dragging the view. */
  pan(): void {}

  /** The wheel draws the camera out behind the ant, and back into her eye. */
  zoom(steps: number): void {
    const { first, to } = ANT_EYE.behindMm;
    const most = LEAVE_STEPS + Math.log(to / first) / Math.log(PER_WHEEL_STEP);
    this.#wheel = clamp(this.#wheel - steps, 0, most);
  }

  /** Which way she looks (radians). */
  get angles(): { readonly yaw: number; readonly pitch: number } {
    this.#lookAngles.yaw = this.#yaw;
    this.#lookAngles.pitch = this.#pitch;
    return this.#lookAngles;
  }

  /** How far (x, y, z) lies to the right of where she looks (radians), as seen from above her. */
  bearingOf(x: number, y: number, z: number): number {
    const to = this.#v.set(x, y, z).sub(this.#feet);
    return Math.atan2(to.dot(this.#right), to.dot(this.#ahead));
  }

  /** Which way she looks on a map (radians, clockwise from its top): from above, or `upright`. */
  mapHeading(upright: boolean): number {
    const { x, y, z } = this.#ahead;
    return Math.atan2(x, upright ? y : -z);
  }

  distanceTo(x: number, y: number, z: number): number {
    return this.#v.set(x, y, z).distanceTo(this.#feet);
  }

  /** How far behind the ant the camera is (mm); 0: at her eye. */
  get behindMm(): number {
    return Math.min(this.#behindMm, this.#roomMm);
  }

  /** Moves the camera towards where the wheel wants it. */
  advance(dt: number): void {
    this.#tugS += dt;
    this.#tug += ((this.tugged ? 1 : 0) - this.#tug) * ease(FOLLOW_PER_S.tug, dt);
    const out = this.#wheel - LEAVE_STEPS;
    const goal = out < 0 ? 0 : ANT_EYE.behindMm.first * PER_WHEEL_STEP ** out;
    this.#behindMm += (goal - this.#behindMm) * ease(FOLLOW_PER_S.wheel, dt);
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
    this.#standBody();
    this.#levelHead();
    this.#findRoom();
    const outside = smooth(Math.min(1, this.behindMm / OUTSIDE_MM));
    const up = this.#aimLook(outside);
    const at = this.#eyeAt(camera.position, outside).addScaledVector(this.#look, -this.behindMm);
    this.#shake(at);
    if (this.#overGround) at.y = Math.max(at.y, this.#groundAt(at.x, at.z) + CLEAR_MM);
    const look = this.#look;
    this.#m.makeBasis(this.#right, up, look.negate());
    camera.quaternion.setFromRotationMatrix(this.#m);
    this.#setLens(camera, outside);
    camera.updateMatrixWorld();
    this.#aim(at, look.negate());
  }

  /** Pulled about by what she holds: short jerks with rests between, never the same twice. */
  #shake(at: Vector3): void {
    if (this.#tug < 0.01) return;
    const t = this.#tugS;
    const mm = this.#tug * TUG_MM * Math.max(0, 0.35 + Math.sin(t * 2.3) * Math.sin(t * 3.7));
    at.addScaledVector(this.#right, Math.sin(t * 23) * mm);
    at.addScaledVector(this.#up, Math.sin(t * 17.3) * mm * 0.5);
  }

  /** Where the camera looks, `outside` her by so much, into `#look`; returns its up. */
  #aimLook(outside: number): Vector3 {
    const pitch = clamp(this.#pitch - ANT_EYE.behindTilt * outside, -MAX_PITCH, MAX_PITCH);
    const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
    this.#look.copy(this.#ahead).multiplyScalar(cos).addScaledVector(this.#headUp, sin);
    return this.#v.copy(this.#headUp).multiplyScalar(cos).addScaledVector(this.#ahead, -sin);
  }

  /** Her eye, which is ahead of her middle; seen from outside, her middle. */
  #eyeAt(out: Vector3, outside: number): Vector3 {
    out.copy(this.#feet).addScaledVector(this.#up, ANT_EYE.upMm);
    return out.addScaledVector(this.#ahead, ANT_EYE.aheadMm * (1 - outside));
  }

  /** How far back the camera may go before a wall of the nest: in at once, out again slowly. */
  #findRoom(): void {
    const { to } = ANT_EYE.behindMm;
    if (this.#overGround || this.#behindMm === 0) {
      this.#roomMm = to;
      return;
    }
    this.#aimLook(1);
    const { x, y, z } = this.#eyeAt(this.#v, 1);
    const { x: lx, y: ly, z: lz } = this.#look;
    let room = 0;
    while (room < this.#behindMm + WALL_MM) {
      const next = room + FEEL_MM;
      if (this.#inSoil(x - lx * next, y - ly * next, z - lz * next)) break;
      room = next;
    }
    const free = Math.max(0, room - WALL_MM);
    this.#roomMm = Math.min(free, this.#roomMm + ROOM_BACK_MM);
  }

  #aim(at: Vector3, look: Vector3): void {
    for (const focus of [this.#sharp, this.#shadow, this.#plants]) {
      focus.x = at.x + look.x * AHEAD_MM;
      focus.y = at.y + look.y * AHEAD_MM;
      focus.z = at.z + look.z * AHEAD_MM;
    }
  }

  #setLens(camera: PerspectiveCamera, outside: number): void {
    const { nearMm: near, farMm, behindFov } = ANT_EYE;
    const fov = this.fovDeg * (1 - (1 - behindFov) * outside);
    if (camera.fov === fov && camera.near === near) return;
    camera.fov = fov;
    camera.near = near;
    camera.far = farMm;
    camera.updateProjectionMatrix();
  }

  /** Her body: on her surface, headed where the player looks. */
  #standBody(): void {
    const ahead = this.#ahead.copy(this.#north).applyAxisAngle(this.#up, this.#yaw);
    this.body.at.copy(this.#feet);
    this.#right.crossVectors(this.#up, ahead);
    this.#m.makeBasis(this.#right, this.#up, ahead);
    this.body.turn.setFromRotationMatrix(this.#m);
  }

  /** Her head: nearly level on rolling ground; sets `#headUp`, `#ahead` and `#right`. */
  #levelHead(): void {
    const [flat, steep] = HEAD.steep;
    const t = smooth(clamp((flat - this.#up.y) / (flat - steep), 0, 1));
    const share = HEAD.share + (1 - HEAD.share) * t;
    this.#headUp.copy(this.#up);
    if (share < 1) {
      this.#q.setFromUnitVectors(UP, this.#up).slerp(LEVEL, 1 - share);
      this.#headUp.copy(UP).applyQuaternion(this.#q);
      this.#turnTo(this.#up, this.#headUp, this.#ahead);
    }
    this.#right.crossVectors(this.#ahead, this.#headUp).normalize();
  }

  /** Turns `v` as `from` turns to `to`, and keeps it square to that. */
  #turnTo(from: Vector3, to: Vector3, v: Vector3): void {
    v.applyQuaternion(this.#q.setFromUnitVectors(from, to));
    v.addScaledVector(to, -v.dot(to)).normalize();
  }

  /** How much the ground rises under her towards (dx, dz), mm a mm. */
  #rise(dx: number, dz: number): number {
    const { x, z } = this.#feet;
    const sx = dx * STANCE_MM;
    const sz = dz * STANCE_MM;
    return (this.#groundAt(x + sx, z + sz) - this.#groundAt(x - sx, z - sz)) / (2 * STANCE_MM);
  }
}

/** The share of the way gone in `dt` seconds at `perS`. */
function ease(perS: number, dt: number): number {
  return 1 - Math.exp(-perS * dt);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
