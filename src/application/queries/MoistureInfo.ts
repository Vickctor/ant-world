/**
 * The soil's moisture (M1-09), 0 … 1 per cell, row by row: the garden's ground (rows along
 * +z from −half, columns along +x) and the nest slice (rows from the top down). The arrays
 * are copies, the same ones while `version` stays.
 */
export interface MoistureInfo {
  readonly version: number;
  readonly surface: Float32Array;
  readonly surfaceCols: number;
  readonly surfaceRows: number;
  readonly surfaceCellMm: number;
  readonly nest: Float32Array;
  readonly nestCols: number;
  readonly nestRows: number;
  readonly nestCellVoxels: number;
  /** The snow lying on the garden's ground (mm, M4-01b). */
  readonly snowMm: number;
  /** The brood and store chambers' soil. */
  readonly brood: number;
  readonly store: number;
}
