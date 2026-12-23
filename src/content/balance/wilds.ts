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
  places: {
    // Wood-boring beetle grubs in the mould: about four pieces a day, a fly's protein each. A
    // stone centipede hunts under the bark by touch.
    rottenLog: {
      food: {
        kind: 'woodGrubs',
        chance: 0.35,
        scale: [0.85, 1.15],
        seasons: { spring: 0.8, summer: 1, autumn: 0.8, winter: 0.3 },
      },
      peril: { kind: 'centipede', everyMs: 45 * 60_000, mostADay: 4 },
    },
  },
} as const;
