import { NEEDS_BALANCE } from './needs';

/**
 * The colony a new game starts with (M1-02): an established Lasius niger colony in its
 * second year, small enough to follow every ant.
 */
export const STARTING_COLONY = {
  workers: 12,
  /** A colony starting in fresh soil (M3-04, the owner's choice): fewer workers. */
  freshWorkers: 10,
  // Lasius niger workers live a year or more; the starting ones are a few days to two months old.
  workerAgeDays: [4, 60],
  queenAgeDays: [380, 460],
  // Food in the nest for a full meter: two real days at the normal tempo (M1-04).
  reserveBioDays: NEEDS_BALANCE.fullBioDays,
} as const;

/**
 * The young of a summer nest (M2-09, ADR-0050): every stage at once, about one and a half
 * per worker (estimate), so the first workers hatch on the first day and the queen's laying
 * starts from a nest that already has young to care for.
 */
export const STARTING_BROOD = [
  { stage: 'egg', count: 6, ageDays: 4, progress: 0.5 },
  { stage: 'larva', count: 5, ageDays: 18, progress: 0.3 },
  { stage: 'larva', count: 5, ageDays: 28, progress: 0.75 },
  { stage: 'pupa', count: 3, ageDays: 38, progress: 0.4 },
  { stage: 'pupa', count: 3, ageDays: 46, progress: 0.85 },
] as const;

/**
 * How many live ants the game keeps (M2-01, ADR-0031; 1000 since M8-05, ADR-0149): each is an
 * individual, so their arrays hold this many, and a pupa that has no room waits.
 */
export const COLONY_LIMITS = {
  maxAnts: 1_000,
} as const;

/**
 * The room in the nest (M2-07, ADR-0041): the nest's cavities give it, as in life, and the
 * queen lays less the fuller it is. Estimates: a dug chamber with its tunnel is about 2 cm³,
 * room for about 50 ants (M8-05: a worker's body is a few mm³, and they rest side by side on
 * the walls), so a nest dug all through holds the most the game keeps.
 */
export const COLONY_ROOM = {
  cavityMm3PerAnt: 40,
  /** In a rest chamber (M8-23, estimate): a dug one gives room for about 220 ants, not 65. */
  restMm3PerAnt: 12,
  /** Laying is `1 − fill²`: three quarters at half full, half at 70%, a fifth at 90%. */
  crowdingPower: 2,
  maxAnts: COLONY_LIMITS.maxAnts,
  /** The colony panel tells that the nest is filling up from this full. */
  fillingFrom: 0.7,
} as const;

/**
 * Bigger colonies for the debug panel (M1-11): a new game with this many workers, to watch a
 * crowd and measure it. The colony grows on its own once brood hatches (M2-01).
 */
export const DEBUG_COLONY = {
  workerChoices: [12, 50, 150, 300, 600, 1_000],
  /** `?debug&ants=` takes up to this many. */
  maxWorkers: 1_000,
} as const;

/**
 * How the colony's ants walk and rest between their work (M1-06: who goes out is the
 * `LaborAllocator`'s choice, content/balance/labor.ts). Millimetres and milliseconds. The
 * queen stays in the brood chamber and moves slowly (a Lasius niger queen is about 9 mm
 * long, twice a worker).
 */
export const COLONY_WANDER = {
  worker: {
    speedMmPerS: [10, 16],
    pauseMs: [400, 2_500],
  },
  queen: {
    speedMmPerS: [2.5, 4],
    pauseMs: [5_000, 18_000],
  },
  /**
   * Resting in a big colony (M8-05, ADR-0149): with more workers than `from` those with nothing
   * to do spread over a chamber's walls and stand there, looking for work every `pauseMs`. Each
   * time one strolls on by the chance (from / workers)², so about as many stroll as before.
   * It looks for a free place for about `steps` cells. With a rest chamber (M8-23), this share
   * of their strolls leads there (`chamberShare`).
   */
  rest: { from: 150, pauseMs: [4_000, 10_000], steps: 24, chamberShare: 0.7 },
  /** Waypoints per chamber, along its floor: at these fractions of its half width. */
  chamberSpots: [-0.5, 0, 0.5],
} as const;
