import type { CameraFocus } from '../ports/CameraFocus';

/**
 * The minimap's way to the camera (M7-02d): where it looks, and a click that sends it elsewhere.
 * The 3D view attaches its camera once it is up; until then (and without one) nothing moves.
 */
export class CameraController {
  #focus: CameraFocus | null = null;

  attach(focus: CameraFocus | null): void {
    this.#focus = focus;
  }

  /** The ground point the camera looks at, or null without a 3D view. */
  get focus(): CameraFocus | null {
    return this.#focus;
  }

  /** `nearMm`: from farther than this it comes that near, too. */
  lookAt(x: number, z: number, nearMm?: number): void {
    this.#focus?.lookAt(x, z, nearMm);
  }
}
