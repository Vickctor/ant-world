/** The HUD's own timing (real time; nothing in the model depends on it). */
export const HUD_BALANCE = {
  /**
   * The quiet line that tells of an ant the player knew (M2-03): it fades by itself after
   * `showMs`, and at most `max` show at once (the oldest gives way).
   */
  departureNotice: { showMs: 45_000, max: 3 },
} as const;
