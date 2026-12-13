import { SLICE_MAX_ZOOM, type SliceCameraPose, type SliceCameraRig } from './SliceCameraRig';
import type { ViewPath } from './ViewSwitcher';

type MutablePose = { -readonly [K in keyof SliceCameraPose]: SliceCameraPose[K] };

/** The whole slice, square on: where the camera arrives from the garden. */
const OVERVIEW: SliceCameraPose = { zoom: 1, panX: 0, panY: 0, yaw: 0, pitch: 0 };

/**
 * The slice's half of the camera path (ADR-0019): arriving, the camera starts zoomed in on
 * the top of the entrance shaft and pulls back to the whole slice; leaving, it goes the other
 * way, into the shaft.
 */
export class SliceViewPath implements ViewPath {
  readonly #rig: SliceCameraRig;
  readonly #entrance: SliceCameraPose;
  readonly #from: MutablePose = { ...OVERVIEW };
  readonly #to: MutablePose = { ...OVERVIEW };
  readonly #at: MutablePose = { ...OVERVIEW };

  /**
   * `entranceX`: the shaft's x from the slice centre (mm); `topY`: the slice top above its
   * centre. The rig keeps the view inside the slice, so the top is as high as it goes.
   */
  constructor(rig: SliceCameraRig, entranceX: number, topY: number) {
    this.#rig = rig;
    this.#entrance = { zoom: SLICE_MAX_ZOOM, panX: entranceX, panY: topY, yaw: 0, pitch: 0 };
  }

  begin(leg: 'leave' | 'arrive'): void {
    if (leg === 'leave') {
      Object.assign(this.#from, this.#rig.pose);
      Object.assign(this.#to, this.#entrance);
    } else {
      Object.assign(this.#from, this.#entrance);
      Object.assign(this.#to, OVERVIEW);
    }
  }

  at(t: number): void {
    const a = this.#from;
    const b = this.#to;
    const p = this.#at;
    p.zoom = a.zoom * (b.zoom / a.zoom) ** t;
    p.panX = a.panX + (b.panX - a.panX) * t;
    p.panY = a.panY + (b.panY - a.panY) * t;
    p.yaw = a.yaw + (b.yaw - a.yaw) * t;
    p.pitch = a.pitch + (b.pitch - a.pitch) * t;
    this.#rig.setPose(p);
  }
}
