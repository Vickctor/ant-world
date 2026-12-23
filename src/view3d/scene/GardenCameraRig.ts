import type { PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';
import type { MutableViewFocus, ViewFocus } from './ViewFocus';

/** An orbit around a point on the ground (mm, radians). Yaw 0 looks along −z. */
export interface GardenCameraPose {
  readonly targetX: number;
  readonly targetZ: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
}

export type MutableGardenPose = { -readonly [K in keyof GardenCameraPose]: GardenCameraPose[K] };
type MutablePose = MutableGardenPose;

export interface GardenCameraLimits {
  /** The target stays within ±half of the patch centre. */
  readonly halfMm: number;
  readonly minDistanceMm: number;
  readonly maxDistanceMm: number;
  readonly minPitch: number;
  readonly maxPitch: number;
}

const FIELD_OF_VIEW_DEG = 35;
/**
 * The far clip plane: the scene's own, or this many times the camera's distance when it is out
 * over the 20 m forest (M7-02c), so the forest's far side stays in view.
 */
/** Across the 20 m forest to the horizon behind it (MR-05). */
const BASE_FAR_MM = 27_000;
const FAR_PER_DISTANCE = 3;
const ZOOM_PER_STEP = 1.12;
/** The camera keeps at least this far above the ground under it. */
const CLEARANCE_MM = 8;

/**
 * The garden camera (docs/ARCHITECTURE.md, view classes): a perspective orbit around a
 * point on the ground, with pan, turn and zoom within limits. The target follows the ground
 * height, so the view does not sink into a dip. The pose math is pure (`gardenCameraEye`,
 * `clampGardenPose`), and the pose is changed in place: gestures and a turning camera
 * allocate nothing per frame.
 */
export class GardenCameraRig implements CameraRig {
  readonly #limits: GardenCameraLimits;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #eye = new Float64Array(3);
  readonly #focus: MutableViewFocus = { x: 0, y: 0, z: 0, distance: 1 };
  readonly #pose: MutablePose = { targetX: 0, targetZ: 0, yaw: 0, pitch: 0, distance: 0 };

  constructor(
    limits: GardenCameraLimits,
    heightAt: (x: number, z: number) => number,
    pose: GardenCameraPose,
  ) {
    this.#limits = limits;
    this.#heightAt = heightAt;
    clampGardenPose(pose, limits, this.#pose);
  }

  /** The current pose; it changes in place with every gesture. */
  get pose(): GardenCameraPose {
    return this.#pose;
  }

  /** What the camera looked at when it was last placed. */
  get focus(): ViewFocus {
    return this.#focus;
  }

  get limits(): GardenCameraLimits {
    return this.#limits;
  }

  /** 0 at the farthest zoom, 1 at the closest, even in scale. */
  closeness(): number {
    const { minDistanceMm, maxDistanceMm } = this.#limits;
    const span = Math.log(maxDistanceMm / minDistanceMm);
    return span > 0 ? 1 - Math.log(this.#pose.distance / minDistanceMm) / span : 1;
  }

  setPose(pose: GardenCameraPose): void {
    clampGardenPose(pose, this.#limits, this.#pose);
  }

  /** Moves the target `fraction` (0..1) of the way towards (x, z) on the ground. */
  focusToward(x: number, z: number, fraction: number): void {
    const p = this.#pose;
    p.targetX += (x - p.targetX) * fraction;
    p.targetZ += (z - p.targetZ) * fraction;
    clampGardenPose(p, this.#limits, p);
  }

  /** Moves the distance `fraction` (0..1) of the way to `distance`, evenly in scale. */
  distanceToward(distance: number, fraction: number): void {
    const p = this.#pose;
    p.distance *= (distance / p.distance) ** fraction;
    clampGardenPose(p, this.#limits, p);
  }

  orbit(yawRadians: number, pitchRadians: number): void {
    const p = this.#pose;
    p.yaw += yawRadians;
    p.pitch += pitchRadians;
    clampGardenPose(p, this.#limits, p);
  }

  pan(dx: number, dy: number, viewportHeight: number): void {
    const p = this.#pose;
    const perPixel =
      (2 * p.distance * Math.tan((FIELD_OF_VIEW_DEG * Math.PI) / 360)) /
      Math.max(1, viewportHeight);
    const across = -dx * perPixel;
    // Dragging the ground down pulls it towards the camera: the target moves away.
    const along = (dy * perPixel) / Math.max(Math.sin(p.pitch), 0.35);
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    p.targetX += across * c - along * s;
    p.targetZ -= across * s + along * c;
    clampGardenPose(p, this.#limits, p);
  }

  zoom(steps: number): void {
    const p = this.#pose;
    p.distance /= ZOOM_PER_STEP ** steps;
    clampGardenPose(p, this.#limits, p);
  }

  apply(camera: PerspectiveCamera): void {
    const p = this.#pose;
    const targetY = this.#heightAt(p.targetX, p.targetZ);
    const focus = this.#focus;
    focus.x = p.targetX;
    focus.y = targetY;
    focus.z = p.targetZ;
    focus.distance = p.distance;
    const eye = this.#eye;
    gardenCameraEye(p, targetY, eye);
    const ground = this.#heightAt(eye[0] ?? 0, eye[2] ?? 0) + CLEARANCE_MM;
    camera.position.set(eye[0] ?? 0, Math.max(eye[1] ?? 0, ground), eye[2] ?? 0);
    camera.lookAt(p.targetX, targetY, p.targetZ);
    const far = Math.max(BASE_FAR_MM, p.distance * FAR_PER_DISTANCE);
    if (camera.fov !== FIELD_OF_VIEW_DEG || camera.far !== far) {
      camera.fov = FIELD_OF_VIEW_DEG;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
}

/** The camera position of `pose` around a target at height `targetY`, into `out` (x, y, z). */
export function gardenCameraEye(pose: GardenCameraPose, targetY: number, out: Float64Array): void {
  const flat = Math.cos(pose.pitch) * pose.distance;
  out[0] = pose.targetX + Math.sin(pose.yaw) * flat;
  out[1] = targetY + Math.sin(pose.pitch) * pose.distance;
  out[2] = pose.targetZ + Math.cos(pose.yaw) * flat;
}

/** `t` (0..1) of the way from `a` to `b`, into `out`; the yaw turns the short way round. */
export function lerpGardenPose(
  a: GardenCameraPose,
  b: GardenCameraPose,
  t: number,
  out: MutablePose,
): void {
  const turn = Math.PI * 2;
  let dyaw = (b.yaw - a.yaw) % turn;
  if (dyaw > Math.PI) dyaw -= turn;
  if (dyaw < -Math.PI) dyaw += turn;
  out.targetX = a.targetX + (b.targetX - a.targetX) * t;
  out.targetZ = a.targetZ + (b.targetZ - a.targetZ) * t;
  out.yaw = a.yaw + dyaw * t;
  out.pitch = a.pitch + (b.pitch - a.pitch) * t;
  // Distance changes geometrically, so the approach feels even all the way down.
  out.distance = a.distance * (b.distance / a.distance) ** t;
}

/** Writes `pose` within `limits` to `out` (which may be `pose`); yaw wrapped to (−π, π]. */
export function clampGardenPose(
  pose: GardenCameraPose,
  limits: GardenCameraLimits,
  out: MutablePose,
): void {
  const turn = Math.PI * 2;
  let yaw = pose.yaw % turn;
  if (yaw <= -Math.PI) yaw += turn;
  if (yaw > Math.PI) yaw -= turn;
  out.targetX = clamp(pose.targetX, -limits.halfMm, limits.halfMm);
  out.targetZ = clamp(pose.targetZ, -limits.halfMm, limits.halfMm);
  out.yaw = yaw;
  out.pitch = clamp(pose.pitch, limits.minPitch, limits.maxPitch);
  out.distance = clamp(pose.distance, limits.minDistanceMm, limits.maxDistanceMm);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
