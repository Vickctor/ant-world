/** How often the colony goes up to the cloud (ADR-0169). */
export const CLOUD = {
  /** While it is played; a save is a few hundred KB. */
  syncEveryMs: 120_000,
  /** The first one after the start, so a short game goes up too. */
  firstSyncMs: 15_000,
} as const;
