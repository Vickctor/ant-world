/**
 * The ants' own upgrades (M5-04b, ADR-0128): what their bodies can do, how they work together,
 * and what each role is good at. The same tree rules and prices as the colony's
 * (`UPGRADE_BALANCE`, which takes these in): `cost` and `workerDays` are the first level's.
 * Each is a real trait of ants, with its source in the texts (src/ui/i18n/huAntUpgrades.ts);
 * the numbers are estimates. A list holds one value per level.
 */
export const ANT_UPGRADES = {
  // Every ant's body.
  strongJaws: {
    branch: 'body',
    parent: null,
    gate: { kind: 'stamp', stamp: 'firstWorker' },
    levels: 3,
    rare: { chitin: 8 },
    by: 'surplus',
    cost: { sugar: 2, protein: 0.3 },
    workerDays: 3,
    /** How much less time cutting off a bite takes. */
    biteCut: [0.2, 0.35, 0.5],
  },
  swiftLegs: {
    branch: 'body',
    parent: 'strongJaws',
    gate: { kind: 'workers', count: 25 },
    levels: 3,
    rare: { needles: 12 },
    by: 'surplus',
    cost: { sugar: 4, protein: 0.2 },
    workerDays: 4,
    /** How much faster every ant walks. */
    walkGain: [0.06, 0.12, 0.18],
  },
  clawGrip: {
    branch: 'body',
    parent: 'swiftLegs',
    gate: { kind: 'stamp', stamp: 'day' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** The share of the slowing among ferns and moss it spares. */
    roughCut: [0.3, 0.6],
  },
  warmMuscles: {
    branch: 'body',
    parent: 'swiftLegs',
    gate: { kind: 'stamp', stamp: 'week' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 4, protein: 0.2 },
    workerDays: 4,
    /** The share of the slowing by snow and cold air outside it spares. */
    coldCut: [0.25, 0.5],
  },
  strongNeck: {
    branch: 'body',
    parent: 'strongJaws',
    gate: { kind: 'workers', count: 40 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.2 },
    workerDays: 3,
    /** How much faster loaded ants walk; at 0.1 almost as fast as unloaded. */
    loadedGain: [0.05, 0.1],
  },
  sharpEyes: {
    branch: 'body',
    parent: 'strongJaws',
    gate: { kind: 'stamp', stamp: 'seeds' },
    levels: 3,
    rare: { violetSeed: 6 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0.2 },
    workerDays: 3,
    /** From how much farther the searching ants notice food and aphids. */
    sightGain: [0.3, 0.6, 0.9],
  },
  waxCoat: {
    branch: 'body',
    parent: 'strongJaws',
    gate: { kind: 'stamp', stamp: 'rain' },
    levels: 3,
    rare: { resin: 12 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much less water the colony uses. */
    waterCut: [0.1, 0.2, 0.3],
  },
  toughShell: {
    branch: 'body',
    parent: 'waxCoat',
    gate: { kind: 'workers', count: 60 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.4 },
    workerDays: 4,
    /** The share of the wear of the time outside it spares: the foragers live longer. */
    wearCut: [0.15, 0.3],
  },
  // Working together.
  mouthToMouth: {
    branch: 'team',
    parent: null,
    gate: { kind: 'stamp', stamp: 'honeydew' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much less time handing the food over in the store chamber takes. */
    unloadCut: [0.25, 0.45],
  },
  sharedStomach: {
    branch: 'team',
    parent: 'mouthToMouth',
    gate: { kind: 'workers', count: 40 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 4, protein: 0 },
    workerDays: 4,
    /** How many times longer the colony bears hunger before anyone dies of it. */
    patience: [1.25, 1.5],
  },
  thriftyRest: {
    branch: 'team',
    parent: 'sharedStomach',
    gate: { kind: 'stamp', stamp: 'week' },
    levels: 3,
    rare: { violetSeed: 8 },
    by: 'surplus',
    cost: { sugar: 4, protein: 0 },
    workerDays: 4,
    /** How much less sugar the grown ants burn. */
    sugarCut: [0.05, 0.1, 0.15],
  },
  mutualGrooming: {
    branch: 'team',
    parent: 'mouthToMouth',
    gate: { kind: 'workers', count: 30 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 2, protein: 0 },
    workerDays: 3,
    /** How much less the waste and the dead foul the nest. */
    foulCut: [0.15, 0.3],
  },
  callingScent: {
    branch: 'team',
    parent: 'mouthToMouth',
    gate: { kind: 'workers', count: 35 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much stronger the player's trails draw the ants to the work at their ends. */
    pullGain: [0.5, 1],
  },
  jointHaul: {
    branch: 'team',
    parent: 'callingScent',
    gate: { kind: 'stamp', stamp: 'insect' },
    levels: 3,
    rare: { resin: 10, needles: 8 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0.3 },
    workerDays: 4,
    /** How much more an ant of a squad brings home in one go. */
    squadLoadGain: [0.25, 0.5, 0.75],
  },
  moonShift: {
    branch: 'team',
    parent: 'mouthToMouth',
    gate: { kind: 'workers', count: 50 },
    levels: 3,
    rare: { chitin: 8 },
    by: 'surplus',
    cost: { sugar: 4, protein: 0 },
    workerDays: 4,
    /** The share of the outside workers staying in at night that go out after all. */
    nightGain: [0.3, 0.5, 0.7],
  },
  // The gatherers and the scouts.
  quickTongue: {
    branch: 'gatherers',
    parent: null,
    gate: { kind: 'stamp', stamp: 'aphids' },
    levels: 3,
    rare: { violetSeed: 6 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much less time drinking a crop full takes. */
    drinkCut: [0.15, 0.3, 0.45],
  },
  dewBearers: {
    branch: 'gatherers',
    parent: 'quickTongue',
    gate: { kind: 'stamp', stamp: 'rain' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much more water one trip brings. */
    waterGain: [0.3, 0.6],
  },
  drummingFeelers: {
    branch: 'gatherers',
    parent: 'quickTongue',
    gate: { kind: 'workers', count: 30 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much shorter a round of drumming the aphids is. */
    roundCut: [0.2, 0.35],
  },
  cleanCut: {
    branch: 'gatherers',
    parent: 'quickTongue',
    gate: { kind: 'stamp', stamp: 'insect' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 2, protein: 0.2 },
    workerDays: 3,
    /** How much less husk and shell comes into the nest with the food. */
    huskCut: [0.3, 0.6],
  },
  skyCompass: {
    branch: 'gatherers',
    parent: 'cleanCut',
    gate: { kind: 'workers', count: 60 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 4, protein: 0.2 },
    workerDays: 4,
    /** How much more often the scouts go far out into the forest. */
    farGain: [0.5, 1],
  },
  // The nurses.
  lickedEggs: {
    branch: 'nurses',
    parent: null,
    gate: { kind: 'stamp', stamp: 'firstPupa' },
    levels: 3,
    rare: { resin: 8 },
    by: 'surplus',
    cost: { sugar: 2, protein: 0.2 },
    workerDays: 3,
    /** How much faster the eggs become larvae. */
    eggGain: [0.1, 0.2, 0.3],
  },
  fullArms: {
    branch: 'nurses',
    parent: 'lickedEggs',
    gate: { kind: 'workers', count: 25 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 2, protein: 0 },
    workerDays: 2,
    /** How many times as many young a nurse carries to another chamber at once. */
    carryTimes: [2, 3],
  },
  cocoonHelpers: {
    branch: 'nurses',
    parent: 'lickedEggs',
    gate: { kind: 'workers', count: 40 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.2 },
    workerDays: 3,
    /** How much sooner the pupae hatch. */
    pupaGain: [0.1, 0.2],
  },
  measuredBites: {
    branch: 'nurses',
    parent: 'lickedEggs',
    gate: { kind: 'stamp', stamp: 'week' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.3 },
    workerDays: 4,
    /** How much less food the larvae need to grow as before. */
    larvaCut: [0.08, 0.15],
  },
  queenFirst: {
    branch: 'nurses',
    parent: 'measuredBites',
    gate: { kind: 'workers', count: 60 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 4, protein: 0.2 },
    workerDays: 4,
    /** How many times longer the queen's strength lasts in a famine. */
    queenHolds: [1.3, 1.6],
  },
  // The diggers and the cleaners.
  shovelJaws: {
    branch: 'builders',
    parent: null,
    gate: { kind: 'stamp', stamp: 'firstWorker' },
    levels: 3,
    rare: { chitin: 10 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0.2 },
    workerDays: 3,
    /** How much less time loosening a pellet of soil takes. */
    digCut: [0.15, 0.3, 0.45],
  },
  drainWays: {
    branch: 'builders',
    parent: 'shovelJaws',
    gate: { kind: 'stamp', stamp: 'rain' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 4,
    /** How much slower the young drown in a waterlogged chamber. */
    drownCut: [0.4, 0.7],
  },
  bigCleaners: {
    branch: 'builders',
    parent: 'shovelJaws',
    gate: { kind: 'workers', count: 30 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 2, protein: 0 },
    workerDays: 3,
    /** How much more waste a cleaner takes out in one go. */
    loadGain: [0.4, 0.8],
  },
  undertakers: {
    branch: 'builders',
    parent: 'bigCleaners',
    gate: { kind: 'workers', count: 50 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 2, protein: 0 },
    workerDays: 3,
    /** The share of the dead in the nest that still fouls it, laid aside until carried out. */
    corpsesFoul: [0.5, 0.2],
  },
  moldWatch: {
    branch: 'builders',
    parent: 'bigCleaners',
    gate: { kind: 'stamp', stamp: 'seeds' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How many times longer the spare food keeps. */
    keepsLonger: [1.4, 1.8],
  },
  // The guards and the hunters.
  lockedGrip: {
    branch: 'fighters',
    parent: null,
    gate: { kind: 'stamp', stamp: 'insect' },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.3 },
    workerDays: 3,
    /** How much more seldom the prey tears itself free. */
    slipCut: [0.3, 0.6],
  },
  farPost: {
    branch: 'fighters',
    parent: 'lockedGrip',
    gate: { kind: 'workers', count: 40 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 3,
    /** How much farther round their post the guards watch for the spider. */
    watchGain: [0.3, 0.6],
  },
  spiderSense: {
    branch: 'fighters',
    parent: 'farPost',
    gate: { kind: 'workers', count: 50 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.2 },
    workerDays: 4,
    /** How many fewer ants the spider catches on a visit. */
    caughtCut: [0.2, 0.4],
  },
  carryWounded: {
    branch: 'fighters',
    parent: 'lockedGrip',
    gate: { kind: 'workers', count: 40 },
    levels: 3,
    rare: { resin: 10 },
    by: 'surplus',
    cost: { sugar: 3, protein: 0.3 },
    workerDays: 4,
    /** The share of the ants struck down on a hunt that are carried home and recover. */
    saved: [0.15, 0.3, 0.45],
  },
  soldierMight: {
    branch: 'fighters',
    parent: 'lockedGrip',
    gate: { kind: 'workers', count: 60 },
    levels: 2,
    by: 'surplus',
    cost: { sugar: 3, protein: 0.5 },
    workerDays: 4,
    /** How much more a soldier counts for in a fight and at a post. */
    mightGain: [0.25, 0.5],
  },
} as const;
