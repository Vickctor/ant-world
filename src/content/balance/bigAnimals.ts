const MS_PER_MINUTE = 60_000;

/**
 * The big animals (MV-05, ADR-0176). Times are the garden's, distances mm; how often they come,
 * how long they stay and how many ants they take is the game's own.
 */

/**
 * The common toad sits by the ants' way on damp evenings. Ants were a quarter to three quarters of
 * the prey found in common toads, by place and season (Kolenda et al. 2019 and others).
 */
export const TOAD_BALANCE = {
  strike: {
    cause: 'toad',
    reachMm: 90,
    seenMm: 200,
    catchShare: 0.85,
    mealMs: 4 * MS_PER_MINUTE,
    missMs: 1.5 * MS_PER_MINUTE,
    atMost: 8,
    atMostShare: 0.05,
    awayTryMs: 12 * 60 * MS_PER_MINUTE,
    awayMost: 1,
  },
  minWorkers: 60,
  slotMs: 30 * MS_PER_MINUTE,
  chance: 0.07,
  hoursMin: [18 * 60, 22 * 60],
  seasons: ['spring', 'summer', 'autumn'],
  weather: ['clear', 'overcast', 'rain'],
  dampHours: 18,
  minC: 8,
  staysMs: [35 * MS_PER_MINUTE, 60 * MS_PER_MINUTE],
  graceMs: 2.5 * MS_PER_MINUTE,
  along: [0.3, 0.8],
  asideMm: [55, 75],
  roundMm: [130, 260],
  clear: { entranceMm: 120, pitMm: 110 },
} as const;

/**
 * The sand lizard warms itself on a stone. It leaves most ants alone (E* = −0.94 for ants,
 * Crovetto & Salvidio 2013), so it takes one or two at most.
 */
export const LIZARD_BALANCE = {
  strike: {
    cause: 'lizard',
    reachMm: 150,
    seenMm: 200,
    catchShare: 0.5,
    mealMs: 12 * MS_PER_MINUTE,
    missMs: 6 * MS_PER_MINUTE,
    atMost: 2,
    atMostShare: 0.03,
    awayTryMs: 24 * 60 * MS_PER_MINUTE,
    awayMost: 1,
  },
  minWorkers: 60,
  slotMs: 30 * MS_PER_MINUTE,
  chance: 0.06,
  hoursMin: [8 * 60 + 30, 12 * 60],
  seasons: ['spring', 'summer', 'autumn'],
  weather: ['clear', 'drought', 'heat'],
  dampHours: null,
  minC: 16,
  staysMs: [25 * MS_PER_MINUTE, 45 * MS_PER_MINUTE],
  graceMs: 2 * MS_PER_MINUTE,
} as const;

/** The stones wide enough for the lizard, not too far from the nest (mm). */
export const LIZARD_STONES = { leastMm: 14, withinMm: 300 } as const;

/**
 * Those that only pass through. The hedgehog walks by night and sleeps the winter through; it eats
 * caterpillars, beetles and earthworms (Yalden 1976). The squirrel hides acorns in the autumn.
 */
export const ROAM_BALANCE = {
  hedgehog: {
    // A few minutes of watching at night should bring one (MV-06b).
    slotMs: 12 * MS_PER_MINUTE,
    chance: 0.45,
    hoursMin: [21 * 60, 5 * 60],
    yearDays: [85, 315],
    fromMm: 2_000,
    passMm: [170, 330],
    places: [2, 3],
    clearMm: 85,
    mmPerS: 95,
    searchMs: [6_000, 10_000],
    sitMs: [1_500, 3_000],
    // Comes often, so it leaves seldom: one insect in some six hours of the night.
    leaves: { kind: 'insect', chance: 0.03, share: 0.5 },
    scares: { nearMm: 130, forMs: 4 * MS_PER_MINUTE },
  },
  squirrel: {
    slotMs: 60 * MS_PER_MINUTE,
    chance: 0.36,
    hoursMin: [7 * 60, 17 * 60],
    yearDays: [244, 334],
    fromMm: 2_000,
    passMm: [170, 330],
    places: [2, 3],
    clearMm: 70,
    mmPerS: 420,
    searchMs: [4_000, 6_500],
    sitMs: [3_500, 6_000],
    leaves: { kind: 'acorn', chance: 0.25, share: 1 },
    scares: { nearMm: 130, forMs: 4 * MS_PER_MINUTE },
  },
} as const;
