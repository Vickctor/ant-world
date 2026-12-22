/**
 * Hunting (MS-09, ADR-0066): how a squad overcomes a living insect. Times are motion time; the
 * strengths and rates are the game's own (no source measures them for Lasius niger), set so that
 * the number of ants sent is a real choice. The owner's decisions are in the ADR.
 */
export const HUNT_BALANCE = {
  /**
   * Per kind: `need` ants of the usual size overcome it in `killMs`; with fewer it takes longer,
   * costs more and it more easily tears itself free. `danger`: the ants it costs in a fight of
   * that length with just enough of them. `slip`: how easily it gets away. `tireMs`: how long it
   * can run before it is worn out. `rank`: how tough it is called, in step with `need`.
   */
  kinds: {
    /** Hard-shelled and fast, with strong jaws. */
    beetle: { rank: 'medium', need: 12, killMs: 45_000, danger: 0.85, slip: 2.2, tireMs: 7_000 },
    /** Soft, slow, but it sprays a stinking fluid. */
    nymph: { rank: 'easy', need: 9, killMs: 40_000, danger: 0.65, slip: 2.2, tireMs: 25_000 },
    /**
     * Easy to drive off the aphids, hard to kill: it bleeds a sticky, bitter fluid when seized
     * (reflex bleeding), so it soon gets away from a few ants.
     */
    larva: { rank: 'hard', need: 18, killMs: 60_000, danger: 1.2, slip: 5, tireMs: 20_000 },
    /** Soft and slow; it thrashes about. */
    caterpillar: { rank: 'easy', need: 8, killMs: 40_000, danger: 0.55, slip: 2.2, tireMs: 30_000 },
    /**
     * The wolf spider (MS-11): a few ants do not frighten it, and it bites them. Eight do (the
     * owner's choice, MS-10), even after they have lost one: from `nerve` on it makes off, the sooner the more they are; only a crowd (`holdAt`) holds it long enough
     * to kill it. The estimate is about driving it off.
     */
    spider: {
      rank: 'fearsome',
      ...{ need: 30, killMs: 60_000, danger: 1.2, slip: 1.2, tireMs: 60_000 },
      ...{ holdAt: 3, nerve: 0.233, odds: { few: 0.26, risky: 0.32, good: 0.5 } },
    },
    /** The rare prey (M5-05b). Big, armoured and strong-jawed: a real fight for a big squad. */
    carabus: { rank: 'hard', need: 22, killMs: 60_000, danger: 1.3, slip: 2.2, tireMs: 9_000 },
    /** Soft and slow, but there is a lot of it, and its jaws are strong. */
    grub: { rank: 'hard', need: 20, killMs: 70_000, danger: 0.7, slip: 1.2, tireMs: 40_000 },
    /** Hardly dangerous, but it flings itself out of the ants' grip with a click. */
    elater: { rank: 'medium', need: 14, killMs: 45_000, danger: 0.5, slip: 4, tireMs: 15_000 },
  },
  /** With this many times the ants it needs, an insect no longer gets away. */
  holdAt: 1.15,
  /** A weak squad is in at most this many times the danger. */
  mostDanger: 4,
  /** An insect let alone is whole again after this long. */
  recoverMs: 10 * 60_000,
  /** It loses a piece when it tears itself free with less than this strength left. */
  tornBelow: 0.5,
  /** That piece is this share of its meat. */
  tornShare: 0.25,
  /** The squad gathers on a ring this far from the insect, and sets on it together… */
  stalkMm: 24,
  /** …once this share of it is within `nearMm`, or the first have waited this long. */
  nearMm: 60,
  nearShare: 0.75,
  mostWaitMs: 90_000,
  /** An ant seizes the insect from this close to its body (mm). */
  reachMm: 1.2,
  /** How long an ant holds on before it looks whether the insect is still there. */
  holdMs: 600,
  /** The squad gives up by itself when this share of it is lost (the owner's choice)… */
  giveUpShare: 1 / 3,
  /** …and draws back this far towards the nest. */
  retreatMm: 60,
  /** Where nobody dies, a hurt ant rests this long in the nest (garden time). */
  healMs: 2 * 3_600_000,
  /**
   * The estimate shown beside the slider: the ants sent against those needed, up to which it is
   * called hopeless, risky or a good chance; above it is sure.
   */
  odds: { few: 0.6, risky: 0.9, good: 1.3 },
  /**
   * The chance that a killed insect leaves a shining piece of chitin (M5-05b): the rare ones
   * always, of the old ones a ground beetle and the spider now and then (the owner's choice).
   */
  rareDrop: {
    ...{ beetle: 0.15, nymph: 0, larva: 0, caterpillar: 0, spider: 0.5 },
    ...{ carabus: 1, grub: 1, elater: 1 },
  },
} as const;
