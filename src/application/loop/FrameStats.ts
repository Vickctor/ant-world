/** Rolling frame statistics over the last `size` frames, without allocating per frame. */
export class FrameStats {
  readonly #frameMs: Float64Array;
  readonly #simMs: Float64Array;
  readonly #steps: Uint16Array;
  #next = 0;
  #count = 0;

  constructor(size = 60) {
    if (!Number.isInteger(size) || size < 1) {
      throw new RangeError(`FrameStats size must be a positive integer, got ${size}`);
    }
    this.#frameMs = new Float64Array(size);
    this.#simMs = new Float64Array(size);
    this.#steps = new Uint16Array(size);
  }

  /** `frameMs`: time since the previous frame; `simMs`: time spent stepping the simulation. */
  record(frameMs: number, simMs: number, steps: number): void {
    const i = this.#next;
    this.#frameMs[i] = frameMs;
    this.#simMs[i] = simMs;
    this.#steps[i] = steps;
    this.#next = (i + 1) % this.#frameMs.length;
    this.#count = Math.min(this.#count + 1, this.#frameMs.length);
  }

  get averageFrameMs(): number {
    return this.#average(this.#frameMs);
  }

  get averageSimMs(): number {
    return this.#average(this.#simMs);
  }

  get averageSteps(): number {
    return this.#average(this.#steps);
  }

  /** Peak simulation time per frame in the window. */
  get maxSimMs(): number {
    let max = 0;
    for (let i = 0; i < this.#count; i++) {
      max = Math.max(max, this.#simMs[i] ?? 0);
    }
    return max;
  }

  get framesPerSecond(): number {
    const frameMs = this.averageFrameMs;
    return frameMs > 0 ? 1_000 / frameMs : 0;
  }

  #average(values: Float64Array | Uint16Array): number {
    if (this.#count === 0) {
      return 0;
    }
    let sum = 0;
    for (let i = 0; i < this.#count; i++) {
      sum += values[i] ?? 0;
    }
    return sum / this.#count;
  }
}
