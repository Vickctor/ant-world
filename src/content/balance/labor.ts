import { SOLDIER_BALANCE } from './soldiers';

/**
 * The colony's work outside (M1-06, ADR-0024): who goes out, how much an ant brings home and
 * how long the parts of a trip take. Millimetres, milligrams and milliseconds; the sources
 * are in ADR-0024 "Források".
 */
export const LABOR_BALANCE = {
  /**
   * The split of the whole colony a new game starts with (M2-07f, ADR-0046; the owner's
   * choice): about a third go out, as the colony did before the player split it all (a
   * quarter to a half outside, the oldest; about a fifth foraged in a starved subcolony,
   * Planckaert et al. 2019); a third nurse; and a reserve rests (often more than half of a
   * colony's workers are inactive at a time, and they stand in for the active ones:
   * Charbonneau et al. 2017).
   */
  // Digging (M3-01, the owner's choice): 5% from the reserve; with nothing marked they rest.
  crew: { forage: 15, tend: 10, clean: 5, dig: 5, scout: 5, nurse: 35, guard: 0, reserve: 25 },
  scout: {
    /**
     * How near a scout comes to food before it notices it (antennae and smell). Scouts find
     * food by chance (Detrain et al. 2010); the distance is an estimate.
     */
    detectMm: 25,
    /** Waypoints a scout visits on one patrol, then it goes home for a rest. */
    patrolWaypoints: [2, 5],
    restMs: [15_000, 45_000],
    /** Waypoints in the garden, in a ring around the entrance. */
    waypoints: 24,
    waypointRingMm: [30, 230],
    /**
     * Gatherers and tenders with nothing to do look only this near the nest (MS-04, the owner's
     * choice); what lies farther only a scout finds.
     */
    nearMm: 100,
    /**
     * How far from the entrance a scout goes (M7-02c2, the owner's choice): about 1.5 m for a
     * young colony, up to 5 m for a big one, in between by the workers. Wider scouting adds
     * `reachGainMm` (content/balance/upgrades.ts). An estimate: Formica scouts range metres.
     */
    reach: { fewWorkers: 10, fewMm: 1_500, manyWorkers: 300, manyMm: 5_000 },
    /**
     * The share of a scout's waypoints drawn anywhere within its reach; the others stay on the
     * ring round the nest, where most food turns up. An estimate.
     */
    farShare: 0.25,
    /** How many tries for a free cell at a far waypoint before the ring's is taken. */
    farTries: 3,
    nearWaypoints: 12,
    /**
     * With gather marks on the garden (M1-08), a patrol's first waypoint falls in one of them,
     * at most this share of its radius from its centre.
     */
    markSpread: 0.7,
    /** A waypoint in an avoid mark is drawn again, at most this many times. */
    avoidRedraws: 4,
  },
  /** A squad's ant that finds no place at the food waits this long, then looks again (MS-05). */
  rally: { waitMs: [2_000, 6_000] },
  /**
   * Leaving for good (M2-03, ADR-0035): an ant of a game where nobody dies walks to one of the
   * farthest waypoints, this share of them.
   */
  leave: { farShare: 0.25 },
  carry: {
    /** A solid bite, about a worker's own mass (estimate: a worker weighs 1–1.5 mg). */
    biteMg: 1,
    /** A full crop of liquid food: 0.72–0.98 µl at a large drop (Mailleux et al. 2006). */
    cropMg: 0.8,
    /** Loaded ants walk slower: 1.6–1.9 cm/s home against 1.8–2.1 out (Mailleux 2006). */
    speedFactor: 0.9,
  },
  work: {
    /** Cutting off and lifting one bite (estimate; no source found). */
    biteMs: 9_000,
    /** Drinking a full crop: 70–94 s (Mailleux et al. 2006). */
    drinkMs: 80_000,
    /**
     * Handing the food over in the store chamber: about two exchanges per return, each over
     * 5 s and some over 2 min (Planckaert et al. 2019); the mean is an estimate.
     */
    unloadMs: 20_000,
  },
  /** Tending a plant's aphids (M1-07, ADR-0025). */
  tend: {
    /**
     * One round of drumming the aphids and drinking the drops they give (estimate: an
     * aphid gives a drop when an ant drums it, every few minutes).
     */
    roundMs: 30_000,
    /** It goes home once its crop is this full… */
    fullShare: 0.9,
    /** …or with what it has once its trip has lasted this long (estimate). */
    maxTripMs: 8 * 60_000,
    /** At most this many ants tend one plant's aphids at once. */
    maxSlots: 8,
    /**
     * Putting an aphid down on its new plant (M2-08c, estimate): the ant sets it on the stalk
     * and drums it a moment, as it does at the first plant.
     */
    placeAphidMs: 5_000,
    /** Taking a pellet for the aphids' barn, and pressing it on the shell (M3-02b, estimate). */
    takeSoilMs: 3_000,
    placeSoilMs: 6_000,
  },
  /**
   * Carrying the nest's waste out to the midden (M1-10, ADR-0028). Lasius niger keeps its
   * refuse out of the nest on middens near the entrance; the numbers are estimates.
   */
  clean: {
    /** The job is posted once this much waste lies in the nest. */
    postAboveMg: 0.5,
    /** A cleaner carries about its own mass, like a bite. */
    loadMg: 1,
    /** At most this many clean at once. */
    maxSlots: 4,
    /** Picking a load up in the store chamber, and dropping it on the midden. */
    pickMs: 6_000,
    dumpMs: 4_000,
  },
  /**
   * Building the earthworks (M8-02): at most this many at once, how long taking a pellet from the
   * mound and putting it on take (estimates), and how much more it is wanted than digging.
   */
  build: { maxSlots: 12, takeMs: 2_000, placeMs: 3_000, demand: 1.5 },
  /**
   * Digging the player's marks (M3-01, the owner's choices): real pellets, about 1 mm across
   * (Lasius workers carry soil pellets about the size of their head; estimate), so a 2 mm voxel
   * is about 15 of them; each is carried out to the entrance. The tempo is the real one: a
   * chamber of about 20 × 10 voxels takes 3–5 diggers 1–2 days (the scenario test measures it).
   */
  dig: {
    pelletMm: 1,
    /** At most this many dig at once. */
    maxSlots: 12,
    /** Loosening one pellet at the front, and dropping it by the entrance. */
    digMs: 12_000,
    dropMs: 2_000,
    /** The pellets fall in a ring around the entrance (mm). */
    ringMm: [6, 16],
    /** The player's marks: how many, how big, and the rows of roof they leave (voxels). */
    marks: { maxMarks: 6, maxAreaVoxels: 1_200, roofVoxels: 3 },
    /**
     * The chambers the player marks (M3-02, ADR-0055): half widths and half heights by purpose
     * (whole voxels of 2 mm, so a chamber lies on the grid), about the starting nest's; the
     * soil they keep from every hollow and from the other marks; the share of stone a chamber
     * may hold; how far an arched roof carries beyond its soil's flat span
     * (`StabilityRule`); and the most chambers the nest keeps. A brood chamber is 26 mm across:
     * it holds in every layer, in the damp sand too (ADR-0161).
     */
    chambers: {
      radii: {
        brood: [6, 3],
        store: [6, 2],
        wintering: [5, 2],
        treasury: [4, 2],
        rest: [7, 3],
        queen: [5, 3],
        waste: [5, 2],
      },
      wallVoxels: 2,
      maxStoneShare: 0.25,
      vaultFactor: 2.5,
      maxZones: 16,
    },
    /**
     * The mound (M3-01b): loose dry soil lies at about 37° (tangent 0.75); the hole's
     * samples stay clear; the latest 300 pellets show as balls.
     */
    mound: {
      reposeSlope: 0.75,
      clearRadiusMm: 6,
      settleSteps: 256,
      reachMm: 150,
      recentPellets: 300,
      /** The debug panel's soil: a small chamber's worth (800 voxels × 15 pellets). */
      debugPellets: 12_000,
    },
  },
  /**
   * Nursing the young and the queen (M2-02, ADR-0032): the youngest workers do it. How many
   * larvae a nurse keeps up with, and how long the parts of a round take, are estimates: a
   * nurse feeds a larva by mouth in a few seconds, and goes round several before it fetches
   * food again; eggs and cocoons only need licking clean, and the queen has a few nurses of
   * her own. M2-09 (ADR-0050): four larvae a nurse.
   */
  nurse: {
    larvaePerNurse: 4,
    eggCare: 0.2,
    pupaCare: 0.3,
    queenNurses: 2,
    // The young, half keen on nursing or more (under about a month old, lasiusNiger.ts), work
    // around the clock: nurses keep no daily rhythm, foragers do (Sharma et al. 2004).
    awakeFrom: 0.5,
    /** At most this share of the nurses carries the young at once. */
    carryShare: 0.5,
    /** Drawing food from the stores into its crop. */
    fillMs: 8_000,
    /** Feeding the larvae, licking the eggs and cocoons. */
    feedMs: 20_000,
    /** Feeding and grooming the queen. */
    feedQueenMs: 15_000,
    /** Picking a young one up, and putting it down in its new chamber. */
    pickMs: 3_000,
    dropMs: 3_000,
  },
  /** From an ant's centre to the food's edge, as the places round it are counted. */
  reachMm: 2.5,
  /**
   * Eating and drinking at the drawn edge of the food (M8-19): how far the tips of a worker's jaws
   * are in front of her middle with the head down (measured on the model: `bite` and `drink`), a
   * soldier's length against hers; how far the jaws go into a bite and into a drink; and how far
   * apart two ants stand (a body is 1.2 mm wide, with the legs spread 2.8).
   */
  eating: { mouthMm: 1.6, soldier: SOLDIER_BALANCE.length, biteMm: 0.25, sipMm: 0.4, apartMm: 2.2 },
  /** One ant fits per this much of the food's rim; a job never has more places. */
  rimMmPerAnt: 4,
  maxSlots: 12,
  /** Job choice: how much the distance to the food counts, and the walk out of the nest. */
  distanceScaleMm: 100,
  nestDistanceMm: 60,
  /** A job inside a gather mark scores this many times higher (M1-08, ADR-0026). */
  gatherBoost: 3,
  /** Moving average of trip times: the weight of the newest trip. */
  tripWeight: 0.2,
} as const;
