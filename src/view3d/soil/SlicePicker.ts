import { type PerspectiveCamera, Vector3 } from '../gfx/three';

/**
 * Finds the point of the slice's cut face under the pointer: the camera ray through a
 * screen point, met with the plane z = `faceZ` (world mm). The debug dig tool (M0-08) uses
 * it; the game's picker (M1-03) will pick ants as well.
 */
export class SlicePicker {
  readonly #origin = new Vector3();
  readonly #through = new Vector3();

  /**
   * `ndcX`, `ndcY`: the pointer in normalised device coordinates (−1…1, y up). Writes world
   * x and y to `out` and returns true, or false when the ray misses the plane.
   */
  pick(
    camera: PerspectiveCamera,
    ndcX: number,
    ndcY: number,
    faceZ: number,
    out: Float32Array,
  ): boolean {
    this.#origin.setFromMatrixPosition(camera.matrixWorld);
    this.#through.set(ndcX, ndcY, 0.5).unproject(camera);
    const dz = this.#through.z - this.#origin.z;
    if (Math.abs(dz) < 1e-9) return false;
    const t = (faceZ - this.#origin.z) / dz;
    if (t <= 0) return false;
    out[0] = this.#origin.x + (this.#through.x - this.#origin.x) * t;
    out[1] = this.#origin.y + (this.#through.y - this.#origin.y) * t;
    return true;
  }
}
