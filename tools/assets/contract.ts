/** The contract of docs/ASSETS.md, checked on the raw output after export. */
export const CONTRACT = {
  lodCount: 3,
  material: 'palette',
  groundToleranceMm: 0.01,
  sizeRangeMm: [0.2, 120] as const,
  identityTolerance: 1e-6,
  paletteSizePx: 128,
  /** Rigged models (docs/ASSETS.md "A hangya"). */
  requiredClips: ['idle', 'walk', 'carry_walk', 'feed', 'tend', 'rest', 'dead'],
  clipFps: 30,
  loopTolerance: 1e-4,
  footGroundMm: 0.01,
  minFeetDown: 3,
  maxFootSlip: 0.02,
} as const;
