/** Where the garden's camera looks, and a way to send it elsewhere (port, M7-02d). */
export interface CameraFocus {
  /** The ground point the garden's camera looks at (mm). */
  readonly focusX: number;
  readonly focusZ: number;
  /** Slides the garden's camera over (x, z), out of the nest if need be, and as near as `nearMm`. */
  lookAt(x: number, z: number, nearMm?: number): void;
}
