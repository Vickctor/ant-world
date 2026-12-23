import type { SolidThings } from './SolidThings';

/** She feels round her in rings this wide (mm), as far as her head, in so many directions… */
const RINGS_MM = [0.8, 1.7, 2.6, 3.5] as const;
const WAYS = 8;
/** …and what is so far off lifts her by this much less a mm: she leans onto it before it. */
const LEAN = 1.4;
/** She tilts by the heights this far from her middle (mm), at most by this slope. */
const STANCE_MM = 1.2;
const MAX_SLOPE = 2;

/**
 * The height and the tilt of the player's ant on the things that lie on the ground (M9-07): not
 * the bare surface under her middle, but what her legs would span. Allocates nothing.
 */
export class Footing {
  readonly #things: () => SolidThings;

  constructor(things: () => SolidThings) {
    this.#things = things;
  }

  /** How high she stands at (x, z) on what lies there; −∞ on the bare ground. */
  heightAt(x: number, z: number): number {
    const things = this.#things();
    let top = things.topAt(x, z);
    for (const ring of RINGS_MM) {
      for (let k = 0; k < WAYS; k++) {
        const angle = (k * Math.PI * 2) / WAYS;
        const at = things.topAt(x + Math.cos(angle) * ring, z + Math.sin(angle) * ring);
        top = Math.max(top, at - ring * LEAN);
      }
    }
    return top;
  }

  /** Tilts the up at `frame[3]`, the ground's own there (its height `base`), by what lies on it. */
  tilt(frame: Float32Array, base: number): void {
    const [x = 0, , z = 0, ux = 0, uy = 1, uz = 0] = frame;
    const [sx, sz] = [-ux / uy, -uz / uy];
    const d = STANCE_MM;
    const [px, mx] = [base + sx * d, base - sx * d];
    const [pz, mz] = [base + sz * d, base - sz * d];
    let gx = Math.max(px, this.heightAt(x + d, z)) - Math.max(mx, this.heightAt(x - d, z));
    let gz = Math.max(pz, this.heightAt(x, z + d)) - Math.max(mz, this.heightAt(x, z - d));
    const less = Math.min(1, MAX_SLOPE / (Math.hypot(gx, gz) / (2 * d) || 1)) / (2 * d);
    gx *= less;
    gz *= less;
    const length = Math.hypot(gx, 1, gz);
    frame[3] = -gx / length;
    frame[4] = 1 / length;
    frame[5] = -gz / length;
  }
}
