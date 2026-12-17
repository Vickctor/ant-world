import type { PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';
import type { GardenCameraRig } from './GardenCameraRig';
import type { SliceCameraRig } from './SliceCameraRig';
import type { ViewSwitcher } from './ViewSwitcher';

/** Wheel steps past the closest garden zoom, over the entrance, that take the camera down. */
const ENTER_STEPS = 2;
/** Wheel steps past the whole-slice zoom that take the camera back up. */
const EXIT_STEPS = 2;
/** Zooming in this close to the entrance (mm, ground) draws the view onto it… */
const PULL_RADIUS_MM = 90;
/** …once the camera is this close to the ground. */
const PULL_DISTANCE_MM = 260;
/** Share of the way to the entrance the view moves per wheel step. */
const PULL_PER_STEP = 0.3;
/** The view counts as on the entrance within this distance of it (mm). */
const ON_ENTRANCE_MM = 24;
const AT_LIMIT = 1.001;

/**
 * The game's camera (ADR-0019): passes the player's gestures to the visible view's rig, and
 * turns zooming through the garden into the nest and back into a view switch. Zooming in
 * near the entrance draws the view onto it; past the closest zoom the camera goes down the
 * hole. In the slice, zooming out past the whole slice brings it back up. Gestures wait while
 * the camera moves between the views.
 */
export class CameraDirector implements CameraRig {
  readonly #switcher: ViewSwitcher;
  readonly #garden: GardenCameraRig;
  readonly #slice: SliceCameraRig;
  readonly #entranceX: number;
  readonly #entranceZ: number;
  /** Wheel steps pushed against the zoom limit, towards a switch. */
  #overscroll = 0;
  /**
   * While the camera follows an ant (M1-03), zooming only zooms: the ant decides which view
   * is shown, not the entrance.
   */
  following = false;

  constructor(
    switcher: ViewSwitcher,
    garden: GardenCameraRig,
    slice: SliceCameraRig,
    entrance: { readonly x: number; readonly z: number },
  ) {
    this.#switcher = switcher;
    this.#garden = garden;
    this.#slice = slice;
    this.#entranceX = entrance.x;
    this.#entranceZ = entrance.z;
  }

  orbit(yawRadians: number, pitchRadians: number): void {
    if (this.#switcher.switching) return;
    this.#overscroll = 0;
    this.#switcher.rig.orbit(yawRadians, pitchRadians);
  }

  pan(dx: number, dy: number, viewportHeight: number): void {
    if (this.#switcher.switching) return;
    this.#overscroll = 0;
    this.#switcher.rig.pan(dx, dy, viewportHeight);
  }

  zoom(steps: number): void {
    if (this.#switcher.switching || steps === 0) return;
    if (this.following) {
      this.#overscroll = 0;
      this.#switcher.rig.zoom(steps);
    } else if (this.#switcher.visible === 'garden') {
      this.#zoomGarden(steps);
    } else {
      this.#zoomSlice(steps);
    }
  }

  closeness(): number {
    return this.#switcher.rig.closeness();
  }

  apply(camera: PerspectiveCamera): void {
    this.#switcher.rig.apply(camera);
  }

  #zoomGarden(steps: number): void {
    const rig = this.#garden;
    const pose = rig.pose;
    if (steps < 0) {
      this.#overscroll = 0;
      rig.zoom(steps);
      return;
    }
    if (
      pose.distance <= PULL_DISTANCE_MM &&
      this.#fromEntrance(pose.targetX, pose.targetZ) <= PULL_RADIUS_MM
    ) {
      rig.focusToward(this.#entranceX, this.#entranceZ, 1 - (1 - PULL_PER_STEP) ** steps);
    }
    const atLimit = pose.distance <= rig.limits.minDistanceMm * AT_LIMIT;
    rig.zoom(steps);
    if (atLimit && this.#fromEntrance(pose.targetX, pose.targetZ) <= ON_ENTRANCE_MM) {
      this.#overscroll += steps;
      if (this.#overscroll >= ENTER_STEPS) {
        this.#overscroll = 0;
        this.#switcher.show('slice');
      }
    } else {
      this.#overscroll = 0;
    }
  }

  #zoomSlice(steps: number): void {
    const rig = this.#slice;
    const atLimit = rig.zoomFactor <= AT_LIMIT;
    rig.zoom(steps);
    if (steps < 0 && atLimit) {
      this.#overscroll -= steps;
      if (this.#overscroll >= EXIT_STEPS) {
        this.#overscroll = 0;
        this.#switcher.show('garden');
      }
    } else {
      this.#overscroll = 0;
    }
  }

  #fromEntrance(x: number, z: number): number {
    return Math.hypot(x - this.#entranceX, z - this.#entranceZ);
  }
}
