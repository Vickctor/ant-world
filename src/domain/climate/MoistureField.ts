import type { Hashable, StateHasher } from '../core/StateHasher';

/** A moisture field as plain data, for the save (schema 8). */
export interface SavedMoistureField {
  readonly cols: number;
  readonly rows: number;
  /** Row by row, 0 … 1. */
  readonly values: readonly number[];
}

/**
 * A coarse 2D grid of soil moisture, 0 (dust dry) … 1 (soaked), row by row (M1-09,
 * docs/ARCHITECTURE.md "Voxelrács"). The garden's ground is one, the nest slice another; its
 * own rules (`MoistureRules`) change it. Kept apart from the soil, so a change needs no new mesh.
 */
export class MoistureField implements Hashable {
  readonly cols: number;
  readonly rows: number;
  /** The values, row by row; only `MoistureRules` writes them. */
  readonly values: Float64Array;

  constructor(cols: number, rows: number, fill: number | readonly number[]) {
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) {
      throw new RangeError(`Bad moisture field size: ${cols} × ${rows}`);
    }
    this.cols = cols;
    this.rows = rows;
    this.values = new Float64Array(cols * rows);
    if (typeof fill === 'number') {
      this.values.fill(checked(fill));
    } else {
      if (fill.length !== cols * rows) {
        throw new RangeError(`Moisture field needs ${cols * rows} values, got ${fill.length}`);
      }
      for (let i = 0; i < fill.length; i++) this.values[i] = checked(fill[i] ?? Number.NaN);
    }
  }

  static restore(saved: SavedMoistureField): MoistureField {
    return new MoistureField(saved.cols, saved.rows, saved.values);
  }

  at(col: number, row: number): number {
    return this.values[row * this.cols + col] ?? 0;
  }

  /** The mean over `cells` (indices), or `empty` when there are none. */
  mean(cells: Int32Array, empty = 0): number {
    if (cells.length === 0) return empty;
    let sum = 0;
    for (const cell of cells) sum += this.values[cell] ?? 0;
    return sum / cells.length;
  }

  save(): SavedMoistureField {
    return { cols: this.cols, rows: this.rows, values: Array.from(this.values) };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.cols).uint32(this.rows);
    for (const value of this.values) hasher.float64(value);
  }
}

function checked(value: number): number {
  if (!(value >= 0 && value <= 1)) throw new RangeError(`Moisture must be 0 … 1, got ${value}`);
  return value;
}
