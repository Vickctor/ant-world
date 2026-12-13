import type { PerspectiveCamera } from '../gfx/three';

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
  /** Writes the pose to the camera and updates its matrices. */
  apply(camera: PerspectiveCamera): void;
}
