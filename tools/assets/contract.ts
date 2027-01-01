/** The contract of docs/ASSETS.md, checked on the raw output after export. */
export const CONTRACT = {
  lodCount: 3,
  material: 'palette',
  groundToleranceMm: 0.01,
  sizeRangeMm: [0.2, 900] as const,
  identityTolerance: 1e-6,
  paletteSizePx: 128,
  /** Rigged models (docs/ASSETS.md "A hangya"). */
  requiredClips: ['idle', 'walk', 'carry_walk', 'feed', 'tend', 'rest', 'dead'],
  /** What only one of them does: the worker eats out in the garden (M8-19). */
  ownClips: { ant_worker: ['bite', 'drink', 'fight'] } as Readonly<
    Record<string, readonly string[]>
  >,
  /** The garden's living insects (MS-08) need fewer: each what it does. */
  preyClips: {
    prey_beetle: ['idle', 'walk', 'struggle'],
    prey_nymph: ['idle', 'walk', 'struggle'],
    prey_larva: ['idle', 'walk', 'tend', 'struggle'],
    prey_caterpillar: ['idle', 'walk', 'curl', 'struggle'],
    prey_spider: ['idle', 'walk', 'tend', 'struggle'],
    prey_carabus: ['idle', 'walk', 'struggle'],
    prey_grub: ['idle', 'walk', 'curl', 'struggle'],
    prey_elater: ['idle', 'walk', 'struggle'],
  } as Readonly<Record<string, readonly string[]>>,
  clipFps: 30,
  loopTolerance: 1e-4,
  footGroundMm: 0.01,
  minFeetDown: 3,
  maxFootSlip: 0.02,
} as const;
