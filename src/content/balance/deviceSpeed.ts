/** How the first start picks the picture's quality for this machine (ADR-0150). */
export const DEVICE_SPEED = {
  /** The graphics card's test draws a square picture with this side (px). */
  testSidePx: 512,
  /** The card wakes up for this long before it is timed (ms). */
  wakeMs: 60,
  /** One timing takes at least this long (ms), and there are this many: the best one counts. */
  sampleMs: 8,
  samples: 4,
  /** The whole test ends about here, however slow the machine is (ms). */
  limitMs: 400,
  /**
   * Slower than this (ms for one test picture): the light tier. An Apple M5 Pro takes 0.145 ms and
   * draws the medium tier in at most about 6.3 ms, so twice slower still keeps 60 frames.
   */
  mediumMaxMs: 0.3,
  /** Slower than this: the low tier. The light one takes about 1 ms there, a sixth of the medium. */
  lightMaxMs: 1,
} as const;
