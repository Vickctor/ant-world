import { NEEDS_BALANCE } from './needs';

/**
 * The colony a new game starts with (M1-02): an established Lasius niger colony in its
 * second year, small enough to follow every ant.
 */
export const STARTING_COLONY = {
  workers: 12,
  // Lasius niger workers live a year or more; the starting ones are a few days to two months old.
  workerAgeDays: [4, 60],
  queenAgeDays: [380, 460],
  // Food in the nest for a full meter: two real days at the normal tempo (M1-04).
  reserveBioDays: NEEDS_BALANCE.fullBioDays,
} as const;

/**
 * How big the colony grows for now (M2-01, ADR-0031): the MVP keeps about 300 ants as
 * individuals. The queen lays less from `crowdedFrom` of it (adults and young together) and
 * not at all at the limit; a pupa that has no room waits. M2-07 makes this the game's own
 * population control.
 */
export const COLONY_LIMITS = {
  maxAnts: 300,
  crowdedFrom: 0.8,
} as const;

/**
 * Bigger colonies for the debug panel (M1-11): a new game with this many workers, to watch a
 * crowd and measure it. The colony grows on its own once brood hatches (M2-01).
 */
export const DEBUG_COLONY = {
  workerChoices: [12, 50, 150, 300],
  /** `?debug&ants=` takes up to this many. */
  maxWorkers: 500,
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
  /** Waypoints per chamber, along its floor: at these fractions of its half width. */
  chamberSpots: [-0.5, 0, 0.5],
} as const;
