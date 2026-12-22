import { type PerspectiveCamera, Vector3 } from '../gfx/three';
import type { CameraRig } from '../scene/CameraRig';

export interface SamplePose {
  readonly target: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
}

const LIMITS = { minPitch: -0.25, maxPitch: 1.3, maxYaw: 0.95, near: 7, far: 330 } as const;
const AREA = { x: 90, top: 25, bottom: -95, back: -110, front: 5 } as const;
const ZOOM_PER_STEP = 0.88;
/** The share of the way left after a second of gliding. */
const GLIDE = 0.02;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** A free macro camera around a point; presets glide, and it can follow a moving target. */
export class SampleCameraRig implements CameraRig {
  readonly #target = new Vector3();
  readonly #goal = new Vector3();
  readonly #side = new Vector3();
  readonly #up = new Vector3();
  #yaw = 0;
  #pitch = 0;
  #distance = 1;
  #goalYaw = 0;
  #goalPitch = 0;
  #goalDistance = 1;

  constructor(pose: SamplePose) {
    this.glideTo(pose);
    this.settle();
  }

  get distance(): number {
    return this.#distance;
  }

  glideTo(pose: SamplePose): void {
    this.#goal.set(...pose.target);
    this.#goalYaw = pose.yaw;
    this.#goalPitch = pose.pitch;
    this.#goalDistance = pose.distance;
  }

  /** Keeps a moving thing in the middle. */
  follow(target: Vector3): void {
    this.#goal.copy(target);
  }

  settle(): void {
    this.#target.copy(this.#goal);
    this.#yaw = this.#goalYaw;
    this.#pitch = this.#goalPitch;
    this.#distance = this.#goalDistance;
  }

  update(dt: number): void {
    const t = 1 - GLIDE ** dt;
    this.#target.lerp(this.#goal, t);
    this.#yaw += (this.#goalYaw - this.#yaw) * t;
    this.#pitch += (this.#goalPitch - this.#pitch) * t;
    this.#distance *= (this.#goalDistance / this.#distance) ** t;
  }

  orbit(yaw: number, pitch: number): void {
    this.#goalYaw = clamp(this.#goalYaw + yaw, -LIMITS.maxYaw, LIMITS.maxYaw);
    this.#goalPitch = clamp(this.#goalPitch + pitch, LIMITS.minPitch, LIMITS.maxPitch);
  }

  pan(dx: number, dy: number, viewportHeight: number): void {
    const mm = (this.#distance * 0.63) / viewportHeight;
    this.#side.set(Math.cos(this.#yaw), 0, -Math.sin(this.#yaw));
    this.#goal.addScaledVector(this.#side, -dx * mm);
    this.#up.set(0, Math.cos(this.#pitch), -Math.sin(this.#pitch));
    this.#goal.addScaledVector(this.#up, dy * mm);
    this.#goal.x = clamp(this.#goal.x, -AREA.x, AREA.x);
    this.#goal.y = clamp(this.#goal.y, AREA.bottom, AREA.top);
    this.#goal.z = clamp(this.#goal.z, AREA.back, AREA.front);
  }

  zoom(steps: number): void {
    const next = this.#goalDistance * ZOOM_PER_STEP ** steps;
    this.#goalDistance = clamp(next, LIMITS.near, LIMITS.far);
  }

  closeness(): number {
    return clamp(1 - (this.#distance - LIMITS.near) / (LIMITS.far - LIMITS.near), 0, 1);
  }

  apply(camera: PerspectiveCamera): void {
    const flat = Math.cos(this.#pitch) * this.#distance;
    camera.position.set(
      this.#target.x + Math.sin(this.#yaw) * flat,
      this.#target.y + Math.sin(this.#pitch) * this.#distance,
      this.#target.z + Math.cos(this.#yaw) * flat,
    );
    camera.lookAt(this.#target);
    camera.updateMatrixWorld();
  }
}
