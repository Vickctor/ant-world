/**
 * The ant the player walks (M9-02, ADR-0124). She keeps her own pace (10–16 mm/s, slowed by
 * hunger, cold, snow and her load like anyone's); running is hers alone.
 */
export const PLAYER_BALANCE = {
  /** A garden ant in a hurry is about this much faster (estimate). */
  runTimes: 2.5,
  /** Backwards she is slower. */
  backTimes: 0.6,
  /** She is up to her pace, or stands, in about this long (s). */
  easeS: 0.09,
  /** She climbs a stalk from this near its foot (mm). */
  climbMm: 1.3,
  /** This near the middle of the entrance (mm) she goes down into it. */
  entranceMm: 3.5,
  /** Lower than this over the ground (mm) she steps off a plant where she cannot go on. */
  stepOffMm: 3.2,
} as const;
