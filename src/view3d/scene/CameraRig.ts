import type { PerspectiveCamera } from '../gfx/three';

/** One step of `zoom` brings the camera this many times closer. */
export const ZOOM_PER_STEP = 1.12;

/**
 * A camera mode: it owns the pose, takes the player's gestures and places the camera.
 * Gestures are in screen terms (pixels, wheel steps); each rig clamps to its own limits.
 */
export interface CameraRig {
  /** Turns around the target; the slice camera ignores it. */
  orbit(yawRadians: number, pitchRadians: number): void;
  /** Drags the view by `dx`, `dy` pixels of a viewport `viewportHeight` pixels tall. */
  pan(dx: number, dy: number, viewportHeight: number): void;
  /** Positive steps move closer. */
  zoom(steps: number): void;
  /** How near the camera is (M5-01, for the ants' rustle): 0 at its farthest, 1 at its closest. */
  closeness(): number;
  /** Writes the pose to the camera and updates its matrices. */
  apply(camera: PerspectiveCamera): void;
}
