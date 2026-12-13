import type { Adjacency } from './Adjacency';

/** Integer step costs: straight and diagonal (≈ 10·√2) neighbours. */
export const STEP_STRAIGHT = 10;
export const STEP_DIAGONAL = 14;
/** The most neighbours a cell can have (18 in the voxel slice, 8 on the surface). */
export const MAX_NEIGHBORS = 18;
/** Distance-field value of a cell that cannot reach the goal. */
export const UNREACHABLE = 0xffff;
/** Floats per anchor: surface point (mm), then its up direction. */
export const ANCHOR_FLOATS = 6;

/**
 * A region's walkable cells (docs/ARCHITECTURE.md "Navigáció"): the voxel slice and the
 * surface grid both offer this, so distance fields, the pathfinder and locomotion work the
 * same on either. Cell ids are 0..cellCount − 1.
 */
export interface NavGraph {
  readonly cellCount: number;
  /** Grows whenever walkability changes; distance fields remember the version they saw. */
  readonly version: number;
  isWalkable(cell: number): boolean;
  /** Every cell's walkable neighbours and step costs, as bit masks (current with `version`). */
  readonly adjacency: Adjacency;
  /** Writes the walkable neighbours and their step costs; returns how many. */
  neighbors(cell: number, outCells: Int32Array, outCosts: Uint8Array): number;
  /** The cell's surface point and up direction (unit), into `out[offset..offset+5]`. */
  anchor(cell: number, out: Float32Array, offset: number): void;
  /** Whether an ant may walk straight from one cell to the other. */
  lineOfSight(from: number, to: number): boolean;
  /**
   * For continuous ground (the surface): moves the point at `pos[offset..]` onto the ground
   * and writes the ground's up there into `up[upOffset..]`. Returns false where surfaces are
   * discrete (the slice), and changes nothing.
   */
  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): boolean;
}
