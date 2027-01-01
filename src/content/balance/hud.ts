/** The HUD's own timing (real time; nothing in the model depends on it). */
export const HUD_BALANCE = {
  /**
   * The quiet line that tells of an ant the player knew (M2-03): it fades by itself after
   * `showMs`, and at most `max` show at once (the oldest gives way).
   */
  departureNotice: { showMs: 45_000, max: 3 },
  /** A sound's caption (M11-03), real ms. */
  captionMs: 5_000,
  /** The card of new stamps (M2-07): it stamps, then fades over this long (real ms). */
  stampNotice: { showMs: 45_000 },
  /** The line telling that the game went on from an older copy (M2-04). */
  saveFallbackNotice: { showMs: 60_000 },
  /**
   * The line suggesting a new chamber (M3-02d, ADR-0059) comes when the brood chambers get
   * crowded or a food's store is full, and holds until less than this share of the room is
   * used: a little below where it begins (70% and 95%), so it does not flicker.
   */
  chamberSuggestion: { clearsBelow: { brood: 0.6, store: 0.85 } },
  /**
   * The game slows down by itself (MS-01, ADR-0061): why is told for 12 s; a death of hunger
   * slows it once, and again only after a garden day without one.
   */
  slowDown: { toldMs: 12_000, famineOverMs: 86_400_000 },
  /** In an ant (M9-02): the keys, and how it ended, are told this long. */
  antMode: { toldMs: 9_000 },
  /**
   * How far the player's ant smells each thing (M9-04, mm): farther than an ant would (about
   * 25 mm, LABOR_BALANCE.scout.detectMm), so the player finds the way (a choice of play).
   */
  smells: { foodMm: 450, dangerMm: 400, trailMm: 220, nestMm: 2_500, trailStepMm: 28 },
  /** How a squad ended is told this long (MS-05b). */
  squadEnded: { toldMs: 15_000 },
  /** A pheromone trail weaker than the first is told as faint, above the second as strong (MS-06). */
  trails: { grades: [0.3, 0.65] as const },
} as const;
