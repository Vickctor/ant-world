/**
 * The glass farm blueprint (docs/ARCHITECTURE.md, "Méretek"). Sizes are in voxels; the voxel
 * edge is a parameter, not a baked-in constant. The habitat model (M1-01) builds on this.
 */
export const GLASS_FARM = {
  voxelMm: 2,
  widthVoxels: 150,
  heightVoxels: 100,
  depthVoxels: 6,
  /** The soil fills the farm up to this voxel row; the arena is above it. */
  soilTopVoxel: 72,
  frameMm: 14,
} as const;
