/**
 * The forest's special areas (M7-07, ADR-0131). Times are the garden's, distances mm; the numbers
 * are the game's own. Guards and squads stationed there are safe, and so is the area round them.
 */
export const WILD_BALANCE = {
  slotMs: 2 * 3_600_000,
  settleMs: 30 * 60_000,
  mostShare: 0.05,
  awayMost: 2,
  guard: { strength: 6, nearMm: 90 },
  scaredMs: 60 * 60_000,
  attempts: 20,
  perils: {
    heat: { fromMin: 11 * 60, toMin: 16 * 60, airC: 24 },
    flood: { hours: 3 },
  },
  places: {
    // Wood-boring beetle grubs in the mould: two or three pieces a day, a fly's protein each. A
    // stone centipede hunts under the bark by touch.
    rottenLog: {
      food: {
        kind: 'woodGrubs',
        chance: 0.22,
        scale: [0.85, 1.15],
        seasons: { spring: 0.8, summer: 1, autumn: 0.8, winter: 0.3 },
      },
      peril: { kind: 'centipede', everyMs: 45 * 60_000, mostADay: 4 },
    },
    // Nectar beads on the vetches' leaves, outside their flowers: some five a day while they grow.
    // The bare sand is deadly hot around a warm midday.
    sandSlope: {
      food: {
        kind: 'nectar',
        chance: 0.45,
        scale: [0.9, 1.15],
        seasons: { spring: 0.9, summer: 1, autumn: 0.4, winter: 0 },
      },
      peril: { kind: 'heat', everyMs: 30 * 60_000, mostADay: 4 },
    },
    // An earthworm caught on the surface: one in a day or two, but big. The rain that brings it
    // up stands in the hollow.
    mossHollow: {
      food: {
        kind: 'earthworm',
        chance: 0.06,
        scale: [0.85, 1.15],
        seasons: { spring: 1.2, summer: 0.8, autumn: 1.2, winter: 0.2 },
      },
      peril: { kind: 'flood', everyMs: 30 * 60_000, mostADay: 4 },
    },
  },
} as const;
