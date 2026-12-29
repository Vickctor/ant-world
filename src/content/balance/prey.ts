import { AREA_PREY } from './areas';

/**
 * The living prey of the garden (MS-08, ADR-0065): who comes, how it walks and what it does when
 * an ant comes near. Times of coming and going are the garden's time; distances mm, speeds mm/s.
 *
 * Each slot brings exactly one insect, at a drawn moment within it, so two or three are about at
 * a time (a stay of three hours over a slot of an hour and a quarter), and with it those round the
 * nest (`near`) and in the 20 m forest (`far`), without a cap on their number: a count that depends on the past would let an absence end differently from live play.
 */
export const PREY_BALANCE = {
  slotMs: 75 * 60_000,
  /** How long one stays, from coming in at the garden's edge to leaving by it (ms). */
  stayMs: [150 * 60_000, 210 * 60_000],
  /** It sets off for the edge this long before its stay is over. */
  leaveAheadMs: 20 * 60_000,
  kinds: {
    /**
     * A small ground beetle, about 4.5 mm: fast, and runs from ants (speed: estimate, well
     * above a worker's 10–16 mm/s). That Lasius niger hunts it is a simplification.
     */
    beetle: {
      weight: 32,
      speedMmPerS: 18,
      turnRadPerS: 7,
      reachMm: [40, 130],
      pauseMs: [1_500, 9_000],
      reaction: { kind: 'flee', radiusMm: 14, calmMs: 4_000, speedMmPerS: 34 },
    },
    /**
     * A young nymph of the brown marmorated stink bug; Lasius niger cuts the survival of the
     * second and third instars by more than half (Bulgarini et al. 2021). Speed: estimate.
     */
    nymph: {
      weight: 32,
      speedMmPerS: 3,
      turnRadPerS: 2,
      reachMm: [20, 70],
      pauseMs: [4_000, 20_000],
      reaction: { kind: 'flee', radiusMm: 9, calmMs: 6_000, speedMmPerS: 5 },
    },
    /**
     * A seven-spot ladybird's larva: about 1.5 mm/s on a leaf's blade, 4–5 mm/s along an edge
     * (Marks 1977). It takes no notice of the ants, and eats the aphids; about one a day, so
     * the plant's aphids hold out (36 instead of 60 in the long run, if nobody drives it off).
     */
    larva: {
      weight: 5,
      speedMmPerS: 3.5,
      turnRadPerS: 2,
      reachMm: [20, 80],
      pauseMs: [2_000, 8_000],
      reaction: null,
    },
    /**
     * A young moth caterpillar. A larger one walks 10 mm/s; this one is a third as long and
     * takes its time (estimate). Touched, it rolls up and lies still.
     */
    caterpillar: {
      weight: 32,
      speedMmPerS: 1.8,
      turnRadPerS: 0.8,
      reachMm: [15, 50],
      pauseMs: [6_000, 30_000],
      reaction: { kind: 'curl', radiusMm: 7, calmMs: 12_000, speedMmPerS: 0 },
    },
    /**
     * A wolf spider of about 6 mm (MS-11, ADR-0067): it waits, walks a little, waits again, and
     * darts at an ant. It comes once a day by a draw of its own, so not in the slots' (weight 0).
     * Speeds: estimates.
     */
    spider: {
      weight: 0,
      speedMmPerS: 16,
      rushMmPerS: 80,
      turnRadPerS: 9,
      reachMm: [30, 90],
      pauseMs: [5_000, 25_000],
      reaction: null,
      stayMs: [80 * 60_000, 120 * 60_000],
      /** A hunter: it drifts to where the ants come and go, loosely (M7-02, game's own). */
      driftRad: 1.3,
    },
    /**
     * The golden ground beetle (Carabus auratus, M5-05b): a big, fast runner that eats other insects.
     * The rare ones are drawn a third of their real size, as the ants could face them; their
     * speeds are estimates.
     */
    carabus: {
      weight: 0,
      speedMmPerS: 20,
      turnRadPerS: 6,
      reachMm: [50, 150],
      pauseMs: [2_000, 9_000],
      reaction: { kind: 'flee', radiusMm: 15, calmMs: 4_000, speedMmPerS: 32 },
    },
    /**
     * The stag beetle's grub (Lucanus cervus, M5-05b): it lives in rotting wood for years, and
     * crawls out only to find soil to pupate in. Slow and helpless in the open; it curls up.
     */
    grub: {
      weight: 0,
      speedMmPerS: 1.2,
      turnRadPerS: 0.6,
      reachMm: [12, 40],
      pauseMs: [8_000, 40_000],
      reaction: { kind: 'curl', radiusMm: 8, calmMs: 15_000, speedMmPerS: 0 },
    },
    /** A click beetle (M5-05b): it walks slowly and slips from a grip with a click. */
    elater: {
      weight: 0,
      speedMmPerS: 7,
      turnRadPerS: 3,
      reachMm: [30, 90],
      pauseMs: [4_000, 18_000],
      reaction: { kind: 'flee', radiusMm: 10, calmMs: 5_000, speedMmPerS: 16 },
    },
  },
  /**
   * The rare prey instead of a slot's usual insect (M5-05b, ADR-0107): about one a day on the
   * ants' own ground (19 slots), and more in the forest beyond, where the scouts have been.
   */
  rare: { chance: 0.05, farChance: 0.12, weights: { carabus: 3, grub: 2, elater: 3 } },
  /** What the forest's ferny, mossy and flowery parts bring more of (M7-04). */
  areas: AREA_PREY,
  /** Each one's body as a circle (mm): how near an ant gets to it (MS-09). */
  bodyRadiusMm: {
    ...{ beetle: 1.8, nymph: 1.8, larva: 1.9, caterpillar: 2, spider: 2.4 },
    ...{ carabus: 2.6, grub: 2.4, elater: 2.1 },
  },
  /** How often an insect looks for ants near it. */
  lookMs: 500,
  /**
   * Where they walk: off the ground's edge, out of the ants' doorway, and they turn up no
   * nearer the middle (the mound) than `spawnClearMm` (M7-02).
   */
  ground: {
    edgeMarginMm: 35,
    entranceClearMm: 45,
    spawnClearMm: 120,
    /**
     * The debug panel's insects: at the old patch's edge, where they walked in before the forest,
     * in view of the camera's start and clear of the ants round the entrance.
     */
    debugReachMm: 215,
    debugFromMm: 180,
    attempts: 10,
  },
  /**
   * The ladybird larva at the aphids: it takes a share of them, so the fewer there are the
   * longer it looks for the next, and no colony dies out of it.
   */
  aphids: {
    /** It is on the plant and eating this long after it came. */
    settleMs: 20 * 60_000,
    /**
     * The share of the aphids it eats in an hour (estimate from a few dozen aphids a day): about
     * one in eight over a visit.
     */
    sharePerHour: 0.06,
  },
  /**
   * The 20 m forest (M7-02c2c1, ADR-0099): besides its own, a slot brings an insect within a
   * metre of the regions the ants know, at this chance once 24 of them are known (less before).
   */
  far: { chance: 0.8, fullRegions: 24, bandMm: 1000, tries: 8 },
  /**
   * Round the nest (M8-13, ADR-0157): the slot's own insect may be anywhere on the 2 m ground, so
   * the foragers seldom met one. These keep to the clearing, where the ants walk: two or more
   * in sight nearly all the time with 60 workers (measured; at 300 mm half as many).
   */
  near: { perSlot: 2, reachMm: 240 },
  /** A time step longer than this is an absence's: the insects are put where they may be by then. */
  awayStepMs: 5_000,
  /** Room for this many at once (the garden's own, 17 at the very most, and the debug panel's). */
  capacity: 32,
} as const;
