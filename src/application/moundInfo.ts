/**
 * The garden's ground raised by the mound (M3-01b): what the view mirrors onto its own copy
 * of the blueprint's ground. A new object only when the mound changed.
 */
export interface MoundInfo {
  /** The model's `SurfaceRaise.version`: grows with every change. */
  readonly version: number;
  /** Samples along a side of the height grid. */
  readonly side: number;
  /** Raised height per sample (mm), x fastest. */
  readonly heights: Float32Array;
  /** The latest pellets dropped, (x, z) mm pairs; `recentCount` of them hold one. */
  readonly recent: Float32Array;
  readonly recentCount: number;
}
