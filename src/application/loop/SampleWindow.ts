/**
 * The last `size` samples of a measurement (frame time, GPU time) with percentiles.
 * Recording is allocation-free; percentiles sort a preallocated copy, so read them at the
 * presenter rate (4 Hz), not per frame. The performance governor (M11-04) reads p95 from here.
 */
export class SampleWindow {
  readonly #values: Float64Array;
  readonly #sorted: Float64Array;
  #next = 0;
  #count = 0;
  #sortedValid = false;

  constructor(size: number) {
    if (!Number.isInteger(size) || size < 1) {
      throw new RangeError(`SampleWindow size must be a positive integer, got ${size}`);
    }
    this.#values = new Float64Array(size);
    this.#sorted = new Float64Array(size);
  }

  get count(): number {
    return this.#count;
  }

  push(value: number): void {
    this.#values[this.#next] = value;
    this.#next = (this.#next + 1) % this.#values.length;
    this.#count = Math.min(this.#count + 1, this.#values.length);
    this.#sortedValid = false;
  }

  reset(): void {
    this.#next = 0;
    this.#count = 0;
    this.#sortedValid = false;
  }

  /** Nearest-rank percentile, `p` in [0, 100]; 0 when empty. */
  percentile(p: number): number {
    if (this.#count === 0) {
      return 0;
    }
    if (!this.#sortedValid) {
      for (let i = 0; i < this.#count; i++) {
        this.#sorted[i] = this.#values[i] ?? 0;
      }
      this.#sorted.subarray(0, this.#count).sort();
      this.#sortedValid = true;
    }
    const rank = Math.ceil((Math.min(100, Math.max(0, p)) / 100) * this.#count);
    return this.#sorted[Math.max(0, rank - 1)] ?? 0;
  }

  get max(): number {
    return this.percentile(100);
  }

  get mean(): number {
    if (this.#count === 0) {
      return 0;
    }
    let sum = 0;
    for (let i = 0; i < this.#count; i++) {
      sum += this.#values[i] ?? 0;
    }
    return sum / this.#count;
  }
}
