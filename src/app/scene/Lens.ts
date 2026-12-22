/** Nearer than this (mm) the lens starts to blur what is out of focus; from here, in full. */
const BLUR_FROM_MM = 150;
const BLUR_FULL_MM = 60;
const FULL_BLUR = 2.2;
/** Seconds the blur takes to come and go. */
const EASE_S = 0.25;
/** Blur below this is none. */
const NONE = 0.02;

/**
 * The macro lens's blur (MR-01): only close to the garden's ground, and never while the player
 * gives an order, when everything must be sharp (docs/REALISM.md, principle 3).
 */
export class Lens {
  #blur = 0;

  get blur(): number {
    return this.#blur;
  }

  update(dt: number, distanceMm: number, sharp: boolean): void {
    const near = (BLUR_FROM_MM - distanceMm) / (BLUR_FROM_MM - BLUR_FULL_MM);
    const target = sharp ? 0 : FULL_BLUR * Math.min(1, Math.max(0, near));
    this.#blur += (target - this.#blur) * Math.min(1, dt / EASE_S);
    if (target === 0 && this.#blur < NONE) this.#blur = 0;
  }
}
