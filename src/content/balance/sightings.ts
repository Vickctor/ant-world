/** Of what size an animal or a scene is to the eye: the camera sees it from so far (mm). */
const [TINY, SMALL, MIDDLING, BIG] = [320, 620, 950, 2_200] as const;

/** The journal's page of the animals watched (MV-06, ADR-0177). */
export const SIGHTING_BALANCE = {
  /** What is on the screen so long without a break has been seen (s): a scene is short. */
  animalS: 1.2,
  sceneS: 0.35,
  /** Only so much of the screen counts, from its middle (1: all of it). */
  within: 0.88,
  /** The note on a new one stays so long (ms). */
  noteMs: 9_000,
  seenFromMm: {
    ...{ robin: BIG, squirrel: BIG, hedgehog: BIG, toad: BIG, lizard: BIG },
    ...{ antlion: MIDDLING, ladybird: SMALL },
    ...{ butterfly: MIDDLING, bumblebee: MIDDLING, bee: SMALL, dragonfly: MIDDLING },
    ...{ firefly: MIDDLING, midges: SMALL, bushCricket: MIDDLING, snail: MIDDLING },
    ...{ earthworm: MIDDLING, woodlice: SMALL, millipede: SMALL, springtails: TINY },
    ...{ robinMeal: 1_200, hedgehogMeal: 1_800, webCatch: 1_100, cricketEscape: 1_500 },
    ...{ dragonflyHunt: 1_100, fireflyPair: 1_100 },
    ...{ toadStrike: 1_500, lizardStrike: 1_800, antlionStrike: MIDDLING, ladybirdHunt: SMALL },
  },
} as const;

/**
 * What the animals do to each other (MV-06): only to be looked at, so the ants and their stores
 * know nothing of it. Times in seconds, distances mm.
 */
export const FOOD_WEB_BALANCE = {
  /** Of the calm robin's pecks so many bring up a caterpillar. */
  robinShare: 0.3,
  /** Of the hedgehog's places so many hold an earthworm. */
  wormShare: 0.6,
  /** A moth flies into the web once in so long; every other one gets away. */
  moth: { firstS: 14, everyS: 95, strugglesS: 7, hangsS: 40 },
  /** By the toad, or the robin, a bush cricket comes to sit, once in so long, and is off again. */
  cricket: {
    firstS: 9,
    everyS: 48,
    sitsS: 5,
    besideMm: 105,
    leapsMm: 420,
    archMm: 130,
    airS: 0.62,
  },
} as const;
