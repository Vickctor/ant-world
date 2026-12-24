import { NEST_SLICE } from '../blueprints/nestSlice';

/**
 * The earthworks the diggers build in the garden of the mound's soil (M8-03, ADR-0147). A
 * pellet is about a cubic millimetre. All estimates, for play.
 */
export const WORKS_BALANCE = {
  /**
   * The rampart: a raised rim round the entrance. The share of the rain (a cloudburst's too) it
   * keeps out when whole; as it is built, in proportion.
   */
  rampart: { pellets: 240, ringMm: 15, keepsOut: 0.7 },
  /**
   * The depots: a low wall of soil in the garden where the haulers put food down on the way.
   * `clearMm`: no nearer to the entrance, or to each other. Food within `reachMm` of one goes
   * there, when the way home is at least `gain` times as long. One holds `capacityMg` of
   * sugar, protein and water, for the hours given from when it was brought.
   */
  depots: {
    most: 2,
    pellets: 90,
    ringMm: 8,
    clearMm: 120,
    reachMm: 250,
    gain: 2,
    capacityMg: 40,
    freshHours: 30,
    lastsHours: 42,
  },
  /**
   * The second entrance (M8-04, ADR-0148), on the slice's line: a shaft dug straight down this
   * deep, past the shallow chambers, or the way through it would be no shorter from anywhere;
   * 2 × `halfWidthVoxels` + 1 wide; no nearer to the first one than `apartVoxels` (7 cm), or to
   * the slice's sides than `marginVoxels`.
   */
  secondEntrance: {
    firstXVoxel: NEST_SLICE.entranceXVoxel,
    widthVoxels: NEST_SLICE.widthVoxels,
    heightVoxels: NEST_SLICE.depthVoxels,
    voxelMm: NEST_SLICE.voxelMm,
    depthVoxels: 36,
    halfWidthVoxels: 1,
    apartVoxels: 35,
    marginVoxels: 6,
  },
  /**
   * Robbers: other ants find an unguarded depot. The chance in a garden day, and the share of
   * the food there they carry off. A strong guard post near it keeps them away.
   */
  robbery: { chancePerDay: 0.35, share: [0.3, 0.7] },
} as const;
