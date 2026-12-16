import type { Hashable, StateHasher } from '../core/StateHasher';

/** The raised ground as the save holds it (M3-01b, schema 26): the samples above the blueprint. */
export interface SavedRaise {
  /** Samples along a side of the height grid: (cells + 1). */
  readonly side: number;
  /** Raised samples: their index (x fastest) and how much higher they lie (mm, float32). */
  readonly raised: readonly (readonly [number, number])[];
}

/**
 * How much the garden's ground lies above the blueprint's shape (M3-01b, ADR-0054): the soil
 * the diggers carried out, per sample of the height grid, in mm. Only `SurfaceTerrain.raise`
 * and `slide` change it, so it is the one changing part of the ground; the rest stays a pure
 * function of the blueprint. Also keeps the latest pellets dropped, for the view: they are
 * neither saved nor hashed (after a load the mound shows no fresh pellets).
 */
export class SurfaceRaise implements Hashable {
  readonly side: number;
  /** Raised height per sample (mm); written only through `SurfaceTerrain`. */
  readonly heights: Float32Array;
  /** The latest pellets as (x, z) mm pairs, a ring of `recentCapacity`. */
  readonly recent: Float32Array;
  #recentCount = 0;
  #recentNext = 0;
  #version = 0;

  constructor(saved: SavedRaise, recentCapacity = 0) {
    this.side = saved.side;
    this.heights = new Float32Array(saved.side * saved.side);
    this.recent = new Float32Array(2 * recentCapacity);
    for (const [k, mm] of saved.raised) {
      if (!Number.isInteger(k) || k < 0 || k >= this.heights.length) {
        throw new RangeError(`Raised sample ${k} is not on the ${saved.side}² grid`);
      }
      if (!(mm >= 0)) throw new RangeError(`Raised sample ${k} lies below the ground`);
      this.heights[k] = mm;
    }
  }

  /** An unraised grid of `side`² samples. */
  static flat(side: number, recentCapacity = 0): SurfaceRaise {
    return new SurfaceRaise({ side, raised: [] }, recentCapacity);
  }

  /** Grows with every change of the heights or the latest pellets. */
  get version(): number {
    return this.#version;
  }

  /** How many of the latest pellets `recent` holds. */
  get recentCount(): number {
    return this.#recentCount;
  }

  /** Marks a change of `heights` (by `SurfaceTerrain`). */
  touch(): void {
    this.#version++;
  }

  /** Remembers a pellet dropped at (x, z); the oldest is forgotten when the ring is full. */
  remember(x: number, z: number): void {
    const capacity = this.recent.length / 2;
    if (capacity === 0) return;
    this.recent[2 * this.#recentNext] = x;
    this.recent[2 * this.#recentNext + 1] = z;
    this.#recentNext = (this.#recentNext + 1) % capacity;
    this.#recentCount = Math.min(capacity, this.#recentCount + 1);
    this.#version++;
  }

  /**
   * Takes over `heights` from a copy of the model's (the view's own ground, M3-01b), with
   * the latest pellets; `version` is the model's, so a mirror only follows real changes.
   */
  mirror(heights: Float32Array, recent: Float32Array, recentCount: number, version: number): void {
    this.heights.set(heights);
    this.recent.set(recent.subarray(0, Math.min(recent.length, this.recent.length)));
    this.#recentCount = Math.min(recentCount, this.recent.length / 2);
    this.#version = version;
  }

  save(): SavedRaise {
    const raised: [number, number][] = [];
    const heights = this.heights;
    for (let k = 0; k < heights.length; k++) {
      const mm = heights[k] ?? 0;
      if (mm !== 0) raised.push([k, mm]);
    }
    return { side: this.side, raised };
  }

  hashInto(hasher: StateHasher): void {
    const heights = this.heights;
    hasher.uint32(this.side);
    for (let k = 0; k < heights.length; k++) {
      const mm = heights[k] ?? 0;
      if (mm !== 0) hasher.uint32(k).float64(mm);
    }
  }
}
