/**
 * The vertical nest slice under the entrance (ADR-0011, docs/ARCHITECTURE.md "Méretek").
 * Sizes are in voxels; the voxel edge is a parameter, not a baked-in constant. These are the
 * starting values; the voxel measurement (M0-08) settles them.
 */
export const NEST_SLICE = {
  voxelMm: 2,
  widthVoxels: 150,
  /** From the surface down. */
  depthVoxels: 100,
  /** Front to back: the slice is thin, so the camera sees every tunnel. */
  thicknessVoxels: 6,
} as const;
