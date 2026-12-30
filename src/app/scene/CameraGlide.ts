import type { SelectionController } from '@application/controllers/SelectionController';
import type { CameraFocus } from '@application/ports/CameraFocus';
import type { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import type { ViewSwitcher } from '@view3d/scene/ViewSwitcher';

/** The share of the way the camera glides per second (exponential): there in about half a second. */
const GLIDE_PER_S = 8;
/** Closer than this (mm) the glide is over. */
const THERE_MM = 1;

/**
 * The garden camera's glide to a point the minimap sent it to (M7-02d): it comes up from the nest
 * first if need be, and a picked ant is no longer followed. A drag or a key on the way ends it.
 */
export class CameraGlide implements CameraFocus {
  readonly #rig: GardenCameraRig;
  readonly #switcher: ViewSwitcher;
  readonly #selection: SelectionController;
  #toX = 0;
  #toZ = 0;
  #near = Number.POSITIVE_INFINITY;
  #gliding = false;
  /** Where the glide left the camera last frame: moved from there, the player took it over. */
  #leftX = Number.NaN;
  #leftZ = Number.NaN;

  constructor(rig: GardenCameraRig, switcher: ViewSwitcher, selection: SelectionController) {
    this.#rig = rig;
    this.#switcher = switcher;
    this.#selection = selection;
  }

  get focusX(): number {
    return this.#rig.pose.targetX;
  }

  get focusZ(): number {
    return this.#rig.pose.targetZ;
  }

  lookAt(x: number, z: number, nearMm = Number.POSITIVE_INFINITY): void {
    this.#near = nearMm;
    this.#toX = x;
    this.#toZ = z;
    this.#gliding = true;
    this.#leftX = Number.NaN;
    this.#selection.stopFollowing();
    if (this.#switcher.active !== 'garden') this.#switcher.show('garden');
  }

  /** Per frame while the garden is in sight. */
  update(dtSeconds: number): void {
    if (!this.#gliding || this.#switcher.switching) return;
    const pose = this.#rig.pose;
    if (Math.hypot(pose.targetX - this.#leftX, pose.targetZ - this.#leftZ) > THERE_MM) {
      this.#gliding = false;
      return;
    }
    const share = 1 - Math.exp(-GLIDE_PER_S * dtSeconds);
    this.#rig.focusToward(this.#toX, this.#toZ, share);
    if (pose.distance > this.#near) this.#rig.distanceToward(this.#near, share);
    const { targetX, targetZ } = pose;
    this.#leftX = targetX;
    this.#leftZ = targetZ;
    const nearEnough = pose.distance <= this.#near * 1.02;
    if (nearEnough && Math.hypot(targetX - this.#toX, targetZ - this.#toZ) < THERE_MM) {
      this.#gliding = false;
    }
  }
}
