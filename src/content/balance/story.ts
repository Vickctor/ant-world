/**
 * The forest's great events (M5-03a, ADR-0127). The owner chose an event every two or three
 * garden days, and that a cloudburst runs deeper than rain, drowns young and a few workers but
 * never the queen, and spoils food in a shallow store. The rest are the game's own numbers.
 */
export const STORY_BALANCE = {
  gapDays: [2, 3],
  /** By day, when a player is likely about. */
  omenMin: [8 * 60, 20 * 60],
  cloudburst: {
    /** The other events are quiet days until the feast comes (M5-03b). Winter brings snow. */
    chance: { spring: 0.5, summer: 0.6, autumn: 0.5, winter: 0 },
    modeScale: { kid: 0.6, normal: 1, realistic: 1.2 },
    /** So it comes one to two hours after its omen: sealing takes thirteen minutes at most. */
    aheadHours: 1,
    hours: 2,
    minWorkers: 20,
    weakWorkers: 40,
    drownShare: 0.04,
    storeShare: 0.3,
    mildScale: 0.5,
    gentleScale: 0.5,
  },
} as const;
