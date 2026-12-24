import { ANT_UPGRADES } from './antUpgrades';
import { WILD_PASSAGES } from './wildPassages';

/**
 * The colony's upgrades (M2-08, ADR-0049; the tree M5-04, ADR-0094): each one a real behaviour
 * of the ants, with its source in the ADR and its text in src/ui/i18n. Five branches; a
 * branch's first upgrade is opened by a stamp, the others by their parent's first level and one
 * condition (`gate`). `cost` is the first level's material, taken from the surplus as the work
 * goes on, `workerDays` its work in worker-days at the reference temperature; a higher level
 * costs `levelFactor` times as much, and `points` upgrade points. An effect given as a list
 * holds one value per level. The numbers are estimates; M2-09 (ADR-0050) made the protein a
 * third of a mg, so a normal colony can make the first ones in its first week.
 *
 * `by` says how it is made: from the `surplus` and the workers' time (`ProjectWork`), or of
 * soil by the ants' own trips (M3-02b, ADR-0057): the aphids' tenders `carrying` it, or the
 * diggers `digging`; those take no food.
 */
export const UPGRADE_BALANCE = {
  /**
   * Biological days of the colony's use it keeps back: only what lies above them, the
   * surplus („Többlet”), can go into an upgrade. A quarter of a full meter (NEEDS_BALANCE;
   * M2-09, ADR-0050: at half of it a normal colony's protein seldom had any to give).
   */
  keepBioDays: 10,
  /** The share of the workers' time that goes into the upgrade being made. */
  workShare: 0.1,
  /** How many times the first level's material and work a level costs (M5-04: 1× / 2× / 4×). */
  levelFactor: [1, 2, 4],
  /** The upgrade points a level costs (M5-04). */
  points: [1, 2, 4],
  /**
   * The levels that can be made now. The third also costs one or two of the forest's rare
   * materials (`rare`, mg; M5-05b, ADR-0107): a find is 4–10 mg, so two or three finds each.
   */
  openLevels: 3,
  /**
   * What earns upgrade points besides the missions (M5-04): a new stamp, every so many
   * observations, a killed insect, the spider driven off, a web torn down (M7-06). Each gives one.
   */
  pointsFrom: { stamp: 1, observationsPerPoint: 5, hunt: 1, spider: 1, web: 1 },
  /** The points the debug panel gives at a click, to try the tree. */
  debugPoints: 5,
  upgrades: {
    // The workers and their foraging (M5-04, ADR-0094).
    strongRecruit: {
      branch: 'workers',
      parent: null,
      gate: { kind: 'stamp', stamp: 'insect' },
      levels: 3,
      rare: { resin: 12 },
      by: 'surplus',
      cost: { sugar: 4, protein: 0 },
      workerDays: 4,
      /**
       * How many more haulers a food item calls (estimate): Lasius niger lays more trail and
       * recruits more for bigger and better food (Beckers et al. 1993; Mailleux et al. 2000).
       */
      haulBoost: [1.5, 1.8, 2.1],
    },
    ruleSlots: {
      branch: 'workers',
      parent: null,
      gate: { kind: 'workers', count: 25 },
      // Each level adds room for one more of the colony's rules (M10-11, ADR-0141).
      levels: 3,
      by: 'surplus',
      cost: { sugar: 4, protein: 0 },
      workerDays: 3,
    },
    fullCrop: {
      branch: 'workers',
      parent: 'strongRecruit',
      gate: { kind: 'stamp', stamp: 'honeydew' },
      levels: 3,
      rare: { violetSeed: 8 },
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 3,
      /**
       * How much more a forager's crop takes of a liquid (estimate): Lasius niger foragers fill
       * their crops more at a rich source (Mailleux, Deneubourg & Detrain 2000, 2003).
       */
      cropGain: [0.2, 0.35, 0.5],
    },
    routeKnowledge: {
      branch: 'workers',
      parent: 'fullCrop',
      gate: { kind: 'workers', count: 50 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 4, protein: 0 },
      workerDays: 4,
      /**
       * How much faster loaded ants walk a trail, on top of the trail's own (estimate): they
       * learn the route's landmarks and use them with the pheromone (Evison et al. 2008;
       * Czaczkes et al. 2013).
       */
      trailSpeed: [0.1, 0.2],
    },
    lastingTrail: {
      branch: 'workers',
      parent: 'routeKnowledge',
      gate: { kind: 'stamp', stamp: 'week' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 4, protein: 0 },
      workerDays: 4,
      /** How many times longer a trail lasts without a loaded ant (estimate; Beckers et al. 1993). */
      trailLasts: [1.5, 2],
    },
    widerScouting: {
      branch: 'workers',
      parent: 'strongRecruit',
      gate: { kind: 'workers', count: 30 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.2 },
      workerDays: 3,
      /** How far round the entrance the idle foragers search (mm; estimate, 100 without it). */
      searchMm: [150, 200],
      /** How much farther the scouts go into the 20 m forest (mm; M7-02c2, estimate). */
      reachGainMm: [500, 1_000],
    },
    cutting: {
      branch: 'workers',
      parent: 'widerScouting',
      gate: { kind: 'stamp', stamp: 'seeds' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.3 },
      workerDays: 4,
      /**
       * How much bigger a piece they cut off a big item and carry at once (estimate): workers
       * cut food too big for one into loads (Hölldobler & Wilson 1990).
       */
      biteGain: [0.25, 0.5],
    },
    // The queen and the young.
    larvaFeast: {
      branch: 'brood',
      parent: null,
      gate: { kind: 'stamp', stamp: 'firstWorker' },
      levels: 3,
      rare: { violetSeed: 6, chitin: 4 },
      by: 'surplus',
      cost: { sugar: 2, protein: 0.3 },
      workerDays: 3,
      /**
       * Extra protein the larvae get on top of their ration (estimate). Better fed larvae
       * grow into bigger workers (Wheeler 1986).
       */
      proteinExtra: [0.5, 0.75, 1],
      /** How much more a worker reared on the full extra carries (estimate). */
      sizeGain: [0.25, 0.35, 0.45],
      /**
       * How fast the larvae's feeding sets in, per larval stage: at 3, a larva fed richly for
       * its whole stage hatches at about 95% of the gain.
       */
      settlePerStage: 3,
    },
    queenCare: {
      branch: 'brood',
      parent: 'larvaFeast',
      gate: { kind: 'stamp', stamp: 'workers25' },
      levels: 3,
      rare: { resin: 12, violetSeed: 4 },
      by: 'surplus',
      cost: { sugar: 2, protein: 0.3 },
      workerDays: 3,
      /** Nurses that stay with the queen besides the usual ones. */
      extraNurses: [2, 3, 4],
      /** How much more she lays while she gets her extra ration (estimate). */
      layBoost: [0.3, 0.45, 0.6],
      /** Her extra ration at the first level, mg per biological day (estimate); it grows with the boost. */
      upkeep: { sugar: 0.05, protein: 0.02 },
    },
    broodCarrying: {
      branch: 'brood',
      parent: 'larvaFeast',
      gate: { kind: 'stamp', stamp: 'firstPupa' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 2, protein: 0.3 },
      workerDays: 3,
      /**
       * How much faster the young grow, carried each day to the warmest chamber (estimate):
       * nurses move the brood along the nest's warmth (Roces & Núñez 1989, a related ant).
       */
      growthGain: [0.1, 0.2],
    },
    trophicEggs: {
      branch: 'brood',
      parent: 'queenCare',
      gate: { kind: 'workers', count: 50 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 2, protein: 0.5 },
      workerDays: 3,
      /**
       * The share of the young a famine would cost that the queen's trophic eggs save
       * (estimate): unfertile eggs laid as food (Hölldobler & Wilson 1990).
       */
      spared: [0.3, 0.6],
    },
    carefulNurses: {
      branch: 'brood',
      parent: 'broodCarrying',
      gate: { kind: 'workers', count: 75 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.3 },
      workerDays: 4,
      /** How many more of the young one nurse looks after (estimate). */
      careGain: [0.2, 0.4],
    },
    winterFat: {
      branch: 'brood',
      parent: 'queenCare',
      gate: { kind: 'season', season: 'autumn' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 4, protein: 0.2 },
      workerDays: 4,
      /** How much less the colony uses in the cold, on its autumn fat (estimate). */
      coldSaving: [0.15, 0.3],
    },
    soldierRearing: {
      branch: 'brood',
      parent: 'larvaFeast',
      gate: { kind: 'workers', count: 30 },
      levels: 3,
      rare: { chitin: 10 },
      by: 'surplus',
      cost: { sugar: 2, protein: 0.5 },
      workerDays: 4,
      /**
       * The most of the larvae that may grow into soldiers (M8-01b, estimate): the player's
       * direction, the protein and the nurses say how many do. Better fed larvae grow into
       * bigger workers (Wheeler 1986).
       */
      mostShare: [0.2, 0.35, 0.5],
    },
    // The aphids.
    aphidColony: {
      branch: 'aphids',
      parent: null,
      gate: { kind: 'stamp', stamp: 'aphids' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 4,
      /**
       * Aphids the ants carry over to the empty plant, and how many stay on the first one at
       * least (estimate). Ants that tend aphids carry them to new parts of their plants and to
       * new host plants (Way 1963; Hölldobler & Wilson 1990).
       */
      moveAphids: [6, 10],
      /** The plants with aphids at each level (M10-05): the second level fills a third. */
      colonies: [2, 3],
      keepAphids: 4,
    },
    aphidBarn: {
      branch: 'aphids',
      parent: 'aphidColony',
      gate: { kind: 'stamp', stamp: 'honeydew' },
      levels: 2,
      by: 'carrying',
      cost: { sugar: 0, protein: 0 },
      workerDays: 0,
      /** What a level after the first, made from the surplus, costs before `levelFactor`. */
      later: { cost: { sugar: 3, protein: 0 }, workerDays: 4 },
      /**
       * The loads of soil in the finished shell (estimate): a tender brings one on every trip
       * out: 6–7 an hour from the starting colony, about 40 from fifty workers (40 aphids).
       */
      pellets: 60,
      /** The share of the rain's loss (APHID_BALANCE.rainWashPerHour) it keeps off. */
      shelter: 0.9,
      /** How much more honeydew the sheltered aphids give (estimate). */
      honeydewGain: [0.25, 0.4],
    },
    frequentMilking: {
      branch: 'aphids',
      parent: 'aphidColony',
      gate: { kind: 'workers', count: 30 },
      levels: 3,
      rare: { needles: 16 },
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 3,
      /**
       * How much more honeydew the tended aphids give (estimate): tended by Lasius niger, the
       * bean aphid feeds and excretes more (Banks & Nixon 1958).
       */
      honeydewGain: [0.15, 0.25, 0.35],
    },
    aphidGuard: {
      branch: 'aphids',
      parent: 'frequentMilking',
      gate: { kind: 'workers', count: 50 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.2 },
      workerDays: 4,
      /**
       * The share of a ladybird larva's eating the tenders keep off (estimate): Lasius niger
       * drives the aphids' predators away (Banks 1962).
       */
      guarded: [0.3, 0.5],
    },
    aphidEggs: {
      branch: 'aphids',
      parent: 'aphidBarn',
      gate: { kind: 'season', season: 'autumn' },
      levels: 1,
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 3,
      /**
       * How many more aphids hatch in spring from the eggs kept in the nest (M10-01), never
       * more than all of them (estimate; Pontin 1960, a related ant).
       */
      springGain: [0.5],
    },
    // The nest.
    sunChamber: {
      branch: 'nest',
      parent: null,
      gate: { kind: 'stamp', stamp: 'firstPupa' },
      levels: 1,
      by: 'digging',
      cost: { sugar: 0, protein: 0 },
      workerDays: 0,
      /**
       * How much warmer than the rest of the nest the chamber under the stone is, by the
       * weather (°C, estimate): the rocks over ant nests were about 5 °C above the air at
       * midday. In a heat wave the ants leave an overheated stone, so it gives nothing then.
       */
      warmerC: { clear: 5, overcast: 0, rain: 0, drought: 4, heat: 0, snow: 0 },
      /** The weather in which the pupae do not lie there. */
      leftIn: 'heat',
      /** The way dug to it from the entrance shaft: its length and its soil (voxels). */
      way: { gapVoxels: 17, voxels: 150 },
    },
    autoSeal: {
      branch: 'nest',
      parent: 'sunChamber',
      // Opened by sealing the entrance against rain once (MS-07b): no stamp marks that.
      gate: { kind: 'rainSealed' },
      levels: 1,
      by: 'surplus',
      cost: { sugar: 2, protein: 0 },
      workerDays: 3,
    },
    deepChamber: {
      branch: 'nest',
      parent: 'sunChamber',
      gate: { kind: 'season', season: 'autumn' },
      levels: 1,
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 5,
      /** How much warmer the warmest chamber is in the cold, dug below the frost (°C, estimate). */
      warmerC: [2],
      /** The cold it helps in: the warmest chamber below this (°C; where the ants winter). */
      coldBelowC: 10,
    },
    wasteChamber: {
      branch: 'nest',
      parent: 'sunChamber',
      gate: { kind: 'workers', count: 30 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 2, protein: 0 },
      workerDays: 3,
      /**
       * The share of the nest's waste that still fouls it, kept in a chamber of its own
       * (estimate; Hart & Ratnieks 2001, a related ant).
       */
      fouls: [0.5, 0.25],
    },
    humidChamber: {
      branch: 'nest',
      parent: 'wasteChamber',
      gate: { kind: 'stamp', stamp: 'rain' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 2, protein: 0 },
      workerDays: 3,
      /** How much slower the brood chamber's soil dries (estimate). */
      dryingCut: [0.25, 0.5],
    },
    roomierChambers: {
      branch: 'nest',
      parent: 'deepChamber',
      gate: { kind: 'workers', count: 100 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 4, protein: 0.2 },
      workerDays: 5,
      /** How much more room the chambers give (estimate). */
      roomGain: [0.15, 0.3],
    },
    treasury: {
      branch: 'nest',
      parent: 'wasteChamber',
      gate: { kind: 'workers', count: 40 },
      levels: 1,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.2 },
      workerDays: 3,
      /**
       * It lets the player mark a treasury chamber (M5-05a), where the squads' rare materials
       * are kept. Resin in it fouls the nest less: wood ants bring pine resin into the nest,
       * which keeps bacteria and fungi down (Chapuisat et al. 2007; Christe et al. 2003). The
       * share of the fouling it spares, at `fullMg` of resin and up (estimate); half of the resin
       * is spent in `halfLifeBioDays`.
       */
      resin: { foulCut: 0.3, fullMg: 40, halfLifeBioDays: 30 },
    },
    // The surface and fighting.
    formicAcid: {
      branch: 'surface',
      parent: null,
      gate: { kind: 'stamp', stamp: 'workers50' },
      levels: 3,
      rare: { chitin: 12 },
      by: 'surplus',
      cost: { sugar: 3, protein: 0.3 },
      workerDays: 4,
      /**
       * The share of the losses to a hunt and to the spider it spares (estimate): a formicine
       * ant sprays formic acid at its foes (Hölldobler & Wilson 1990).
       */
      lossCut: [0.15, 0.25, 0.35],
    },
    alarmScent: {
      branch: 'surface',
      parent: 'formicAcid',
      gate: { kind: 'workers', count: 30 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0 },
      workerDays: 3,
      /** How much faster the ants of a squad or the alarm walk to it (estimate). */
      gatherGain: [0.25, 0.5],
    },
    braveGuards: {
      branch: 'surface',
      parent: 'alarmScent',
      gate: { kind: 'workers', count: 50 },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.2 },
      workerDays: 4,
      /** How many ants at a post drive the spider off (8 without it; estimate). */
      scareAt: [7, 6],
    },
    legHold: {
      branch: 'surface',
      parent: 'formicAcid',
      gate: { kind: 'stamp', stamp: 'week' },
      levels: 2,
      by: 'surplus',
      cost: { sugar: 3, protein: 0.3 },
      workerDays: 4,
      /**
       * How much faster a squad overpowers its prey, seizing it by the legs (estimate;
       * Hölldobler & Wilson 1990).
       */
      killGain: [0.2, 0.4],
    },
    // The special areas (M7-07, ADR-0131), then the ants' own (M5-04b, ADR-0128).
    ...WILD_PASSAGES,
    ...ANT_UPGRADES,
  },
} as const;
