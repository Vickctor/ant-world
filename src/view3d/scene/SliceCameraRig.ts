import type { PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';
import { freeShare } from './SceneRoot';
import type { MutableViewFocus, ViewFocus } from './ViewFocus';

/** The face of the nest slice the camera looks at, square on (mm). */
export interface SliceFrame {
  readonly centreX: number;
  readonly centreY: number;
  readonly widthMm: number;
  readonly heightMm: number;
  /** z of the slice face; the camera stands in front of it, on +z. */
  readonly faceZ: number;
}

/** Zoom, pan from the slice centre (mm) and tilt (radians) of the slice camera. */
export interface SliceCameraPose {
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly yaw: number;
  readonly pitch: number;
}

const FIELD_OF_VIEW_DEG = 30;
const FRAME_MARGIN = 1.12;
export const SLICE_MAX_ZOOM = 5;
const MAX_ZOOM = SLICE_MAX_ZOOM;
const ZOOM_PER_STEP = 1.12;
/** The camera tilts at most this far from square on, sideways and up or down (ADR-0011). */
const MAX_TILT = Math.PI / 6;

/**
 * The nest slice camera (docs/ARCHITECTURE.md, view classes): at the slice face like at a
 * formicarium, tilting at most ±30° (ADR-0011). Zoom 1 fits the whole slice at any aspect
 * ratio; closer in, the view pans within the slice.
 */
export class SliceCameraRig implements CameraRig {
  readonly #frame: SliceFrame;
  readonly #focus: MutableViewFocus = { x: 0, y: 0, z: 0, distance: 1 };
  #zoom = 1;
  #panX = 0;
  #panY = 0;
  #aspect = 16 / 9;
  /** The share of the canvas's height the bars leave free: the slice fits into that. */
  #free = 1;
  #yaw = 0;
  #pitch = 0;

  constructor(frame: SliceFrame) {
    this.#frame = frame;
  }

  /** 0 with the whole slice in view, 1 at the closest zoom, even in scale. */
  closeness(): number {
    return Math.log(this.#zoom) / Math.log(MAX_ZOOM);
  }

  /** What the camera looked at when it was last placed. */
  get focus(): ViewFocus {
    return this.#focus;
  }

  get zoomFactor(): number {
    return this.#zoom;
  }

  /** A copy of the current pose. */
  get pose(): SliceCameraPose {
    return {
      zoom: this.#zoom,
      panX: this.#panX,
      panY: this.#panY,
      yaw: this.#yaw,
      pitch: this.#pitch,
    };
  }

  /** Moves the camera to `pose`, within the rig's limits. */
  setPose(pose: SliceCameraPose): void {
    this.#zoom = Math.min(MAX_ZOOM, Math.max(1, pose.zoom));
    this.#yaw = Math.min(MAX_TILT, Math.max(-MAX_TILT, pose.yaw));
    this.#pitch = Math.min(MAX_TILT, Math.max(-MAX_TILT, pose.pitch));
    this.#panX = pose.panX;
    this.#panY = pose.panY;
    this.#clampPan();
  }

  /** Moves the view's centre `fraction` (0..1) of the way to (x, y) on the face (mm). */
  focusToward(x: number, y: number, fraction: number): void {
    const f = this.#frame;
    this.#panX += (x - f.centreX - this.#panX) * fraction;
    this.#panY += (y - f.centreY - this.#panY) * fraction;
    this.#clampPan();
  }

  /** Moves the zoom `fraction` (0..1) of the way to `zoom`, evenly in scale. */
  zoomToward(zoom: number, fraction: number): void {
    this.#zoom = Math.min(MAX_ZOOM, Math.max(1, this.#zoom * (zoom / this.#zoom) ** fraction));
    this.#clampPan();
  }

  orbit(yawRadians: number, pitchRadians: number): void {
    this.#yaw = Math.min(MAX_TILT, Math.max(-MAX_TILT, this.#yaw + yawRadians));
    this.#pitch = Math.min(MAX_TILT, Math.max(-MAX_TILT, this.#pitch + pitchRadians));
  }

  pan(dx: number, dy: number, viewportHeight: number): void {
    const perPixel = this.#visibleHeight() / Math.max(1, viewportHeight);
    this.#panX -= dx * perPixel;
    this.#panY += dy * perPixel;
    this.#clampPan();
  }

  zoom(steps: number): void {
    this.#zoom = Math.min(MAX_ZOOM, Math.max(1, this.#zoom * ZOOM_PER_STEP ** steps));
    this.#clampPan();
  }

  apply(camera: PerspectiveCamera): void {
    this.#aspect = camera.aspect;
    this.#free = freeShare(camera);
    this.#clampPan();
    const f = this.#frame;
    const distance = this.#visibleHeight() / 2 / Math.tan((FIELD_OF_VIEW_DEG * Math.PI) / 360);
    const x = f.centreX + this.#panX;
    const y = f.centreY + this.#panY;
    this.#focus.x = x;
    this.#focus.y = y;
    this.#focus.z = f.faceZ;
    this.#focus.distance = distance;
    const flat = Math.cos(this.#pitch) * distance;
    camera.position.set(
      x + Math.sin(this.#yaw) * flat,
      y + Math.sin(this.#pitch) * distance,
      f.faceZ + Math.cos(this.#yaw) * flat,
    );
    camera.lookAt(x, y, f.faceZ);
    if (camera.fov !== FIELD_OF_VIEW_DEG) {
      camera.fov = FIELD_OF_VIEW_DEG;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  #visibleHeight(): number {
    const f = this.#frame;
    const fit = Math.max(f.heightMm / this.#free, f.widthMm / this.#aspect) * FRAME_MARGIN;
    return fit / this.#zoom;
  }

  #clampPan(): void {
    const f = this.#frame;
    const height = this.#visibleHeight();
    const width = height * this.#aspect;
    const maxX = Math.max(0, (f.widthMm * FRAME_MARGIN - width) / 2);
    const maxY = Math.max(0, (f.heightMm * FRAME_MARGIN - height * this.#free) / 2);
    this.#panX = Math.min(maxX, Math.max(-maxX, this.#panX));
    this.#panY = Math.min(maxY, Math.max(-maxY, this.#panY));
  }
}
