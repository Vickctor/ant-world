/**
 * The three modes (M2-03, ADR-0035; docs/PLAN.md "Nehézségi módok"). The species' numbers are
 * the real estimates in every mode; a mode says how much of them the colony uses and what an
 * empty store does to it.
 *
 * - Kid: the colony eats half as much, nobody dies; a very old worker walks away.
 * - Normal: the real use; hunger and thirst kill slowly, a queen lost is followed by a new one
 *   (M10-08), and the last few workers hold on, so the colony can always recover.
 * - Realistic: half the patience, a faster dying, and the queen and the colony can die.
 *
 * `maxAwayHours` (M2-05, ADR-0037; docs/PLAN.md "Nehézségi módok"): how much of an absence the
 * colony lives through; beyond it, it rests. Realistic mode lives through all of it.
 */
/**
 * The queen's visible ageing (M2-07d, ADR-0044), the owner's choice for kid and normal mode:
 * a decline the player sees within a few months, not the species' slow sourced curve. At the
 * game's tempo (20 biological days a real day) a starting queen of about 420 days begins to
 * lay less after about a month, lays about three quarters at half a year, and half after a
 * year, where it stays: the colony shrinks a little, but never dies out of it. Realistic mode
 * keeps the species' curve (content/species/lasiusNiger.ts), and there the queen can die.
 */
const VISIBLE_QUEEN_AGEING = { declineFromDays: 1_000, declineToDays: 7_700, floor: 0.5 } as const;

export const DIFFICULTIES = {
  kid: {
    id: 'kid',
    consumptionScale: 0.5,
    oldAge: 'farewell',
    privationKills: false,
    queenWeakens: false,
    queenDies: false,
    queenSucceeds: false,
    graceScale: 1,
    deathRateScale: 0,
    huntKills: false,
    coldKillsBrood: false,
    huntToll: 1,
    lastWorkers: 3,
    maxAwayHours: 24,
    queenAgeing: VISIBLE_QUEEN_AGEING,
    foraging: { wear: 0, scattered: 1 },
    maxAwayLoss: 1 / 6,
    growthLevels: false,
  },
  normal: {
    id: 'normal',
    consumptionScale: 1,
    oldAge: 'death',
    privationKills: true,
    queenWeakens: true,
    queenDies: false,
    queenSucceeds: true,
    graceScale: 1,
    deathRateScale: 1,
    huntKills: true,
    coldKillsBrood: false,
    huntToll: 1,
    lastWorkers: 3,
    maxAwayHours: 120,
    queenAgeing: VISIBLE_QUEEN_AGEING,
    foraging: { wear: 1, scattered: 0.1 },
    maxAwayLoss: 1 / 6,
    growthLevels: true,
  },
  realistic: {
    id: 'realistic',
    consumptionScale: 1,
    oldAge: 'death',
    privationKills: true,
    queenWeakens: true,
    queenDies: true,
    queenSucceeds: false,
    graceScale: 0.5,
    deathRateScale: 1.5,
    huntKills: true,
    coldKillsBrood: true,
    huntToll: 2,
    lastWorkers: 0,
    maxAwayHours: null,
    queenAgeing: null,
    foraging: { wear: 1.25, scattered: 0.1 },
    maxAwayLoss: null,
    growthLevels: true,
  },
} as const;

/** A new game's mode unless the player picks another; an older save's, too. */
export const DEFAULT_DIFFICULTY = 'normal';
