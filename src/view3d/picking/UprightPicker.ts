import { type Camera, Vector3 } from '../gfx/three';
import { pickUpright } from './uprightPick';

/** A little past the ground point still counts: a thing's foot stands on it (mm). */
const GROUND_SLACK_MM = 4;

/**
 * The upright thing under the pointer (M5-02e): the camera's ray against simple cylinders,
 * stopped by the ground where it meets it first. A few hundred cylinders per pointer move, no
 * mesh raycast.
 */
export class UprightPicker {
  readonly #cylinders: Float64Array;
  readonly #origin = new Vector3();
  readonly #dir = new Vector3();
  readonly #ray = { origin: [0, 0, 0], dir: [0, 0, 0] };

  /** `cylinders`: UPRIGHT_FLOATS numbers each (uprightPick.ts). */
  constructor(cylinders: Float64Array) {
    this.#cylinders = cylinders;
  }

  /**
   * The index of the cylinder under (ndcX, ndcY), or −1; `ground` is the ground point under it
   * ([x, z]), or null where the ray misses the ground.
   */
  pick(camera: Camera, ndcX: number, ndcY: number, ground: ArrayLike<number> | null): number {
    if (this.#cylinders.length === 0) return -1;
    const origin = this.#origin.setFromMatrixPosition(camera.matrixWorld);
    const dir = this.#dir.set(ndcX, ndcY, 0.5).unproject(camera).sub(origin).normalize();
    const ray = this.#ray;
    origin.toArray(ray.origin);
    dir.toArray(ray.dir);
    return pickUpright(ray, this.#cylinders, this.#reach(ground));
  }

  /** How far along the ray the ground is, a little beyond it; unbounded without a ground point. */
  #reach(ground: ArrayLike<number> | null): number {
    const flat = Math.hypot(this.#dir.x, this.#dir.z);
    if (!ground || flat < 1e-6) return Number.POSITIVE_INFINITY;
    const away = Math.hypot((ground[0] ?? 0) - this.#origin.x, (ground[1] ?? 0) - this.#origin.z);
    return (away + GROUND_SLACK_MM) / flat;
  }
}
