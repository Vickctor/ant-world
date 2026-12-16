import type { SurfaceTerrain } from './SurfaceTerrain';

/** The four neighbours of a sample on the grid: steps along x and z. */
const STEP_I = Int8Array.of(1, -1, 0, 0);
const STEP_J = Int8Array.of(0, 0, 1, -1);
/** Height differences below this (mm) do not move any soil. */
const SETTLED_MM = 1e-4;

/**
 * Lets loose soil slide downhill (M3-01b, ADR-0054): where raised ground lies steeper than
 * `slope` (the tangent of the angle of repose) towards a neighbour, half of the excess slides
 * there (soil above the open hole goes outward instead), and the neighbour is looked at
 * next, until every slope is at most `slope` or the
 * step budget is spent. Only raised soil slides (`SurfaceTerrain.slide`), so the blueprint's
 * ground stays, and the volume is kept. Deterministic; allocates nothing after construction.
 */
export class GranularSettler {
  readonly #slope: number;
  readonly #maxSteps: number;
  readonly #stack: Int32Array;
  #lower = 0;
  #into = 0;

  /** `samples`: of the grid it settles; `maxSteps`: samples looked at per call at most. */
  constructor(samples: number, slope: number, maxSteps: number) {
    this.#slope = slope;
    this.#maxSteps = maxSteps;
    this.#stack = new Int32Array(Math.max(16, 4 * samples));
  }

  /** Settles the ground around sample `start`; nothing slides onto a `blocked` sample. */
  settle(terrain: SurfaceTerrain, start: number, blocked: Uint8Array): void {
    const stack = this.#stack;
    let top = 0;
    stack[top++] = start;
    for (let steps = 0; top > 0 && steps < this.#maxSteps; steps++) {
      const k = stack[--top] ?? 0;
      top = this.#spill(terrain, k, blocked, top);
    }
  }

  /** Lets sample `k` spill onto its lower neighbours; pushes what changed. Returns the top. */
  #spill(terrain: SurfaceTerrain, k: number, blocked: Uint8Array, top: number): number {
    const stack = this.#stack;
    let spilled = false;
    for (let d = 0; d < 4; d++) {
      if (!this.#aim(terrain.side, k, d, blocked)) continue;
      if (!this.#slid(terrain, k, this.#lower, this.#into)) continue;
      if (!spilled && top < stack.length) stack[top++] = k;
      spilled = true;
      if (top < stack.length) stack[top++] = this.#into;
    }
    return top;
  }

  /**
   * The neighbour of `k` in direction `d` the slope is measured to (`#lower`), and where the
   * soil goes (`#into`): the neighbour itself, or for a blocked one (the open hole) the
   * sample on the other side, as the ants carry out what would trickle in. False: none.
   */
  #aim(side: number, k: number, d: number, blocked: Uint8Array): boolean {
    const i = k % side;
    const j = (k - i) / side;
    const di = STEP_I[d] ?? 0;
    const dj = STEP_J[d] ?? 0;
    const n = this.#sample(i + di, j + dj, side);
    if (n < 0) return false;
    this.#lower = n;
    this.#into = blocked[n] === 1 ? this.#sample(i - di, j - dj, side) : n;
    return this.#into >= 0 && blocked[this.#into] !== 1;
  }

  /** The sample at (i, j), or -1 off the grid. */
  #sample(i: number, j: number, side: number): number {
    return i < 0 || j < 0 || i >= side || j >= side ? -1 : j * side + i;
  }

  /** Where `k` lies too steep above `lower`, half the excess slides to `into`; whether any did. */
  #slid(terrain: SurfaceTerrain, k: number, lower: number, into: number): boolean {
    const excess =
      terrain.sampleHeight(k) - terrain.sampleHeight(lower) - this.#slope * terrain.cellMm;
    return excess > SETTLED_MM && terrain.slide(k, into, excess / 2) > 0;
  }
}
