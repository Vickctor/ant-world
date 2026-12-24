/**
 * Time away (M2-05, ADR-0037; docs/ARCHITECTURE.md "Réskezelés és távollét"): how a catch-up
 * is cut into steps and run, and the numbers of the time-away labour. The labour's numbers are
 * estimates, set against the walking ants by `tools/calibrate.ts` (the calibration test holds
 * them within ±25%).
 */
export const AWAY_BALANCE = {
  steps: {
    /** A catch-up step is at least this long… */
    minStepMs: 5 * 60_000,
    /** …and an absence of any length takes at most this many (ADR-0002). */
    maxSteps: 8_640,
    /**
     * An absence up to this long is replayed with live steps, so every ant goes on where it
     * would have been (the owner's choice, 2026-12-15).
     */
    replayMaxMs: 2 * 60_000,
  },
  /**
   * The debug panel's jumps forward in time (minutes): a short absence replayed live, and long
   * ones up to the normal mode's cap.
   */
  debugJumpMinutes: [2, 60, 480, 1_440, 4_320, 7_200],
  run: {
    /** A catch-up works this long at a time, then lets a frame be drawn. */
    sliceMs: 8,
    /** A catch-up that lasts longer than this shows its progress. */
    progressAfterMs: 100,
  },
  /**
   * How long the scouts take to come upon a piece of food or a plant's aphids and bring the
   * news home, measured on the walking scouts (2026-12-15, ADR-0037: 104 pieces, 10 runs of
   * four hours, 20–150 workers). Near the nest half the pieces are found within a minute or
   * two, beyond 150 mm much later, and some far ones never: the scouts' waypoints lie 30–230 mm
   * out (LABOR_BALANCE.scout). More scouts help less than in proportion, since their patrols
   * overlap: about by the square root of their number.
   */
  find: {
    /** The mean search (ms × √scouts) for a piece near the nest. */
    nearMs: 150_000,
    /** Where it starts to take much longer, and how steeply (the mean × (1 + (d / farMm)^p)). */
    farMm: 150,
    farPower: 6,
  },
  /**
   * The scouts come to know the 20 m forest while away (M7-02c2b, ADR-0098): a region by the
   * fine forest takes about half an hour's walking of ten scouts, one 5 m out a few hours'
   * of forty.
   */
  explore: { nearMs: 1_800_000, farMm: 1000, farPower: 2 },
  /**
   * Food in the 20 m forest (M7-02c2b): it lies by the regions the scouts walk, so ten of them
   * come upon a piece 3 m out in about ten minutes.
   */
  farFind: { nearMs: 600_000, farMm: 2000, farPower: 2 },
  trips: {
    /** The ways round grass, stones and other ants are this much longer than the straight line. */
    detour: 1.3,
    /** How far up the dandelion's stalk the aphids sit (mm). */
    climbMm: 60,
  },
  /**
   * What the walking ants bring against the model, by job (tools/calibrate.ts, 2026-12-15:
   * 10–300 workers, three seeds; the food came out 5.5% above the walking ants' at 1). Since the
   * hills and the pool (M9-01c–e, 2026-12-23): 15% above them with 10 and 50 workers (12 and 8
   * seeds), 4% with 150 and 300, at 0.95.
   */
  // The soil, against the walking diggers (M3-03, 2026-12-17: 50–300 workers, three seeds, a
  // marked place; the model carried out 17% less than the walking diggers, its way through the
  // nest being an estimate).
  efficiency: { haul: 0.88, tendAphids: 1, cleanNest: 1, dig: 1.21, build: 1 },
  /** Share of a tender's trip spent at the aphids, tending them. */
  tendStandShare: 0.6,
  /**
   * Share of the first plant's tenders' time that carries aphids to the new plant while some are
   * wanted (M2-08c): only a tender with an empty crop picks one up. Calibrated in
   * `tests/scenario/upgrades.test.ts`: six aphids take the walking ants and this 10 minutes each.
   */
  carryAphidShare: 0.75,
  /** Share of their time the outside workers spend outside the nest (wear, M2-03). */
  outsideTimeShare: 0.7,
  nursing: {
    /** A nurse's round: drawing food in the store chamber, walking to the young, feeding. */
    roundMs: 60_000,
    /** Carrying young to the other brood chamber and coming back. */
    carryTripMs: 40_000,
  },
} as const;
