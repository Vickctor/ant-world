/**
 * The colony's young (M2-01, ADR-0031): what the species does not say. Biological time,
 * meter levels 0 … 100.
 */
export const BROOD_BALANCE = {
  /** The eggs a queen lays within this many biological hours share a cohort. */
  batchHours: 24,
  /**
   * What holds the queen's laying back (the owner's choice: protein and everything else, as in
   * life). A factor is 1 from `fullAt` up and falls evenly to `floor` at an empty meter.
   * M2-09 (ADR-0050): protein holds her back from 80, so she lays less before the store is
   * empty, not only when it is.
   */
  laying: {
    protein: { floor: 0, fullAt: 80 },
    sugar: { floor: 0.4, fullAt: 30 },
    water: { floor: 0.4, fullAt: 30 },
    humidity: { floor: 0.3, fullAt: 50 },
    /**
     * The nurses' care (M2-02, ADR-0032): the nurses feed the queen first, so she lays fully
     * with 75% of the nurses wanted, and not at all without any (estimate; ADR-0189): a colony
     * short of nurses does not raise more young than it can feed.
     */
    care: { floor: 0, fullAt: 75 },
    /**
     * The nurses' load: eggs and larvae per worker. Laying is halved at this many, and falls
     * with its square beyond (1 / (1 + (load / half)²)). M2-09 (ADR-0050): 2, so the young
     * stay about what the split's nurses keep up with (estimate).
     */
    broodPerWorkerHalf: 2,
    /**
     * The player's pace of laying (M8-01a, ADR-0110): how much more or less than usual she lays.
     * The nurses set it by how well they feed her (estimate; the shares are the game's own).
     */
    pace: { restrained: 0.6, usual: 1, plentiful: 1.4 },
    /**
     * What the nurses feed her for every egg above the usual (mg, estimate): without it she lays
     * at the usual pace. The larvae from those eggs cost far more, about 0.45 mg of protein each.
     */
    extraEggMg: { sugar: 0.03, protein: 0.02 },
  },
  /**
   * The brood chambers' room (M3-02c, ADR-0056; estimate): the starting two hold about 95 and
   * 63 young, so a growing colony feels them crowded in its first week, and a dug one adds 63.
   */
  // The founding chamber of a nest started in fresh soil (M3-04) is half the young's.
  room: { mm3PerYoung: 36, crowdedFrom: 0.7, takesUntil: 0.9, foundingShare: 0.5 },
  /**
   * Where the young lie (M2-02, ADR-0032), in the soil moisture of the nest (0 … 1; the nest
   * holds about 0.3–0.5). Ant eggs and larvae need damp air and pupae a drier place; workers
   * carry them up and down the nest as it dries and wets (Lasius: estimate from field
   * observations of brood moved with the soil's moisture and warmth).
   */
  siting: {
    /** Eggs and larvae: the wettest brood chamber, none wetter than this. */
    wetMax: 0.6,
    /** Pupae: the driest brood chamber, none drier than this. */
    dryMin: 0.25,
    /** Moved only when the other chamber is this much better. */
    margin: 0.02,
  },
  /**
   * Where each stage lies in its chamber, as a share of the chamber's half width from its
   * middle: eggs at one end, larvae in the middle, pupae at the other (M2-01). The nurses walk
   * to these places (M2-02), and the nest view lays the piles there.
   */
  pileAt: { egg: -0.55, larva: 0, pupa: 0.55 },
  /**
   * A nurse carries a packet of eggs (they stick together), or one larva or pupa (estimate).
   */
  carry: { egg: 6, larva: 1, pupa: 1 },
  /** The queen shows laying this long after an egg (simulated ms): two of her clip's pushes. */
  layShowMs: 4_800,
  /** The debug panel adds this many young at once, to watch them hatch (M2-01). */
  debugAdd: 5,
} as const;
