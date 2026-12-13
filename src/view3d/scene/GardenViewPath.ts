import {
  type GardenCameraPose,
  type GardenCameraRig,
  lerpGardenPose,
  type MutableGardenPose,
} from './GardenCameraRig';
import type { ViewPath } from './ViewSwitcher';

/** Coming back from the nest, the camera stops at least this far from the ground. */
const RETURN_MIN_DISTANCE_MM = 160;

/**
 * The garden's half of the camera path (ADR-0019): leaving, the camera dives onto the nest
 * entrance and looks straight down the hole; arriving, it rises from there to where the
 * player left the garden, or a little farther, so one more zoom does not drop it again.
 */
export class GardenViewPath implements ViewPath {
  readonly #rig: GardenCameraRig;
  readonly #entranceX: number;
  readonly #entranceZ: number;
  readonly #from = pose();
  readonly #to = pose();
  readonly #at = pose();
  /** Where the player was when the camera last left the garden. */
  readonly #left = pose();

  constructor(rig: GardenCameraRig, entranceX: number, entranceZ: number) {
    this.#rig = rig;
    this.#entranceX = entranceX;
    this.#entranceZ = entranceZ;
    copy(rig.pose, this.#left);
  }

  begin(leg: 'leave' | 'arrive'): void {
    if (leg === 'leave') {
      copy(this.#rig.pose, this.#left);
      copy(this.#rig.pose, this.#from);
      this.#dive(this.#left.yaw, this.#to);
    } else {
      this.#dive(this.#left.yaw, this.#from);
      copy(this.#left, this.#to);
      this.#to.distance = Math.max(this.#left.distance, RETURN_MIN_DISTANCE_MM);
    }
  }

  at(t: number): void {
    lerpGardenPose(this.#from, this.#to, t, this.#at);
    this.#rig.setPose(this.#at);
  }

  /** Over the entrance, as close and as steep as the rig allows. */
  #dive(yaw: number, out: MutableGardenPose): void {
    const limits = this.#rig.limits;
    out.targetX = this.#entranceX;
    out.targetZ = this.#entranceZ;
    out.yaw = yaw;
    out.pitch = limits.maxPitch;
    out.distance = limits.minDistanceMm;
  }
}

function pose(): MutableGardenPose {
  return { targetX: 0, targetZ: 0, yaw: 0, pitch: 0, distance: 1 };
}

function copy(from: GardenCameraPose, to: MutableGardenPose): void {
  to.targetX = from.targetX;
  to.targetZ = from.targetZ;
  to.yaw = from.yaw;
  to.pitch = from.pitch;
  to.distance = from.distance;
}
