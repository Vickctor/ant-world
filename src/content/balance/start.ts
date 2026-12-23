/**
 * How a new game starts by the date in the real calendar (M10-09, ADR-0139). Days of the year
 * from 0; the garden year starts in early summer, with the summer colony.
 */
export const START_BALANCE = {
  /** 1 June … 14 July: the usual summer colony (M1-02, M2-09). */
  summer: [151, 194],
  /** 15 July … 31 August, about when Lasius niger flies: a queen founds alone. */
  founding: [195, 242],
  /** The rest of the year: a small colony that winters, or wakes. */
  small: {
    workers: 6,
    brood: [{ stage: 'larva', count: 4, ageDays: 20, progress: 0.4 }],
  },
  /** The queen lands and digs in for this long, then founds (simulated ms). */
  landingMs: 60_000,
  /**
   * The founding queen's young: the oldest pupae hatch after about 2½ biological days, some
   * 17 minutes at the founding's ×200 (a simplification of her six weeks alone).
   */
  foundingBrood: [
    { stage: 'egg', count: 4, ageDays: 3, progress: 0.3 },
    { stage: 'larva', count: 3, ageDays: 20, progress: 0.5 },
    { stage: 'pupa', count: 3, ageDays: 38, progress: 0.83 },
  ],
} as const;
