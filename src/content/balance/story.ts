/**
 * The forest's great events (M5-03a, ADR-0127). The owner chose an event every two or three
 * garden days, and that a cloudburst runs deeper than rain, drowns young and a few workers but
 * never the queen, and spoils food in a shallow store. The rest are the game's own numbers.
 * M5-03b (ADR-0129): the owner chose a feast of the season, each with the spider.
 */
export const STORY_BALANCE = {
  gapDays: [2, 3],
  /** By day, when a player is likely about. */
  omenMin: [8 * 60, 20 * 60],
  cloudburst: {
    /** The other events are feasts (M5-03b), quiet days in winter. Winter brings snow. */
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
  feast: {
    foods: {
      spring: [{ kind: 'bigCaterpillar', scale: 2.5 }],
      summer: [
        { kind: 'raspberry', scale: 1.5 },
        { kind: 'blackberry', scale: 1.4 },
      ],
      autumn: [
        { kind: 'wildApple', scale: 1.3 },
        { kind: 'wildPear', scale: 1.3 },
      ],
      winter: [],
    },
    ringMm: [120, 220],
    /** Time to send a squad, or to post guards. */
    spiderMin: [40, 80],
    spiderFromMm: 120,
    /** The card asks for this long at most (garden ms). */
    asksMs: 2 * 3_600_000,
  },
  /**
   * The winter's events (M10-03, ADR-0134; estimates), instead of a feast: a thaw stirs the
   * ants and they eat more; in a cold snap they spend sugar on their antifreeze, less behind a
   * sealed entrance; meltwater seeps in like rain.
   */
  winter: {
    hours: 6,
    appetite: {
      thaw: { open: 1.3, sealed: 1.3 },
      frost: { open: 1.25, sealed: 1.05 },
      melt: { open: 1, sealed: 1 },
    },
  },
} as const;
