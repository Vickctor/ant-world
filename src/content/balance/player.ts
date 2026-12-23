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
  /** Her middle keeps this far from a trunk, a log or the water, and from a thin stalk (mm). */
  roomMm: 3.2,
  stemRoomMm: 1.1,
  /** This near the middle of the entrance (mm) she goes down into it. */
  entranceMm: 3.5,
  /** Lower than this over the ground (mm) she steps off a plant where she cannot go on. */
  stepOffMm: 3.2,
  /**
   * Her work (M9-04) takes less than the others' (LABOR_BALANCE.work, up to 80 s for a crop full),
   * so the player does not wait; she brings home the same (a choice of play, no estimate).
   */
  work: {
    biteMs: 2_500,
    drinkMs: 6_000,
    unloadMs: 2_000,
    milkMs: 4_000,
    /** Her jaws and antennae reach this far (mm). */
    reachMm: 7,
  },
  /**
   * Fighting (M9-06): the odds are the hunt's (HUNT_BALANCE). She gets hold of an insect from so
   * far to its body, and the squads that wait this near set on it with her (the game's own).
   */
  fight: { seizeMm: 4.5, callMm: 100 },
  /**
   * Her own trail (M9-05) may be longer than a drawn one (DIRECTIVES_BALANCE.trails): she walked
   * it, round whatever stood in her way. From the corner of the middle forest it is 1.4 m.
   */
  trailMm: [60, 1_800] as const,
} as const;
