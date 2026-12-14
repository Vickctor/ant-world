import { type Camera, Vector3 } from '../gfx/three';

/** The ground's height at (x, z), mm. */
export type HeightAt = (x: number, z: number) => number;

/** Where the ground lies, and how finely a ray is walked over it (mm). */
export interface GroundExtent {
  /** Half the patch's side: points beyond it are off the garden. */
  readonly halfMm: number;
  /** The lowest and highest the ground goes. */
  readonly lowMm: number;
  readonly highMm: number;
  /** The step the ray is walked in over that height. */
  readonly stepMm: number;
}

/** Halvings that close in on the crossing once a step went below the ground. */
const BISECTIONS = 10;

/**
 * The point on the garden's ground under the pointer (M1-08, for the marks): the camera ray
 * is walked in small steps through the height band the ground lies in, and the step that went
 * below it is halved down to the crossing. A few hundred height samples per pointer move; no
 * mesh raycast.
 */
export class GroundPicker {
  readonly #heightAt: HeightAt;
  readonly #extent: GroundExtent;
  readonly #origin = new Vector3();
  readonly #dir = new Vector3();

  constructor(heightAt: HeightAt, extent: GroundExtent) {
    this.#heightAt = heightAt;
    this.#extent = extent;
  }

  /** The ground point under (ndcX, ndcY) into `out` ([x, z]); false off the garden. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  pick(camera: Camera, ndcX: number, ndcY: number, out: Float32Array): boolean {
    const origin = this.#origin.setFromMatrixPosition(camera.matrixWorld);
    const dir = this.#dir.set(ndcX, ndcY, 0.5).unproject(camera).sub(origin).normalize();
    const { lowMm, highMm, stepMm, halfMm } = this.#extent;
    if (dir.y >= 0 && origin.y > highMm) return false;
    // The stretch of the ray inside the band the ground lies in.
    let from = 0;
    let to: number;
    if (Math.abs(dir.y) < 1e-6) {
      to = 4 * halfMm;
    } else {
      const toHigh = (highMm - origin.y) / dir.y;
      const toLow = (lowMm - origin.y) / dir.y;
      from = Math.max(0, Math.min(toHigh, toLow));
      to = Math.max(toHigh, toLow);
    }
    let previous = from;
    for (let t = from; t <= to + stepMm; t += stepMm) {
      if (this.#below(t)) {
        let above = previous;
        let below = t;
        for (let k = 0; k < BISECTIONS; k++) {
          const mid = (above + below) / 2;
          if (this.#below(mid)) below = mid;
          else above = mid;
        }
        const x = origin.x + dir.x * below;
        const z = origin.z + dir.z * below;
        if (Math.abs(x) > halfMm || Math.abs(z) > halfMm) return false;
        out[0] = x;
        out[1] = z;
        return true;
      }
      previous = t;
    }
    return false;
  }

  #below(t: number): boolean {
    const o = this.#origin;
    const d = this.#dir;
    return o.y + d.y * t <= this.#heightAt(o.x + d.x * t, o.z + d.z * t);
  }
}
