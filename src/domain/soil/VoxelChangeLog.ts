/** The read side of the change log: consumers keep their own cursor (a sequence number). */
export interface VoxelChangeLogView {
  /** Changes recorded so far; a consumer that has read up to here is up to date. */
  readonly sequence: number;
  /** True when changes after `cursor` were overwritten: the consumer must rebuild fully. */
  lost(cursor: number): boolean;
  /** The cell changed at `sequence` (cursor ≤ sequence < this.sequence, not lost). */
  cellAt(sequence: number): number;
}

/**
 * Every voxel change in order, so navigation, meshing and later stability update only
 * what changed. A ring buffer: a consumer that falls more than `capacity` changes behind
 * learns so through `lost` and rebuilds. Reading allocates nothing.
 */
export class VoxelChangeLog implements VoxelChangeLogView {
  readonly #cells: Int32Array;
  #sequence = 0;

  constructor(capacity = 4_096) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`Change log capacity must be a positive integer, got ${capacity}`);
    }
    this.#cells = new Int32Array(capacity);
  }

  get sequence(): number {
    return this.#sequence;
  }

  record(cell: number): void {
    this.#cells[this.#sequence % this.#cells.length] = cell;
    this.#sequence++;
  }

  lost(cursor: number): boolean {
    return this.#sequence - cursor > this.#cells.length;
  }

  cellAt(sequence: number): number {
    return this.#cells[sequence % this.#cells.length] ?? -1;
  }
}
