/**
 * The three modes (M2-03, ADR-0035; docs/PLAN.md "Nehézségi módok"). The species' numbers are
 * the real estimates in every mode; a mode says how much of them the colony uses and what an
 * empty store does to it.
 *
 * - Kid: the colony eats half as much, nobody dies; a very old worker walks away.
 * - Normal: the real use; hunger and thirst kill slowly, the queen only weakens, and the last
 *   few workers hold on, so the colony can always recover.
 * - Realistic: half the patience, a faster dying, and the queen and the colony can die.
 */
export const DIFFICULTIES = {
  kid: {
    id: 'kid',
    consumptionScale: 0.5,
    oldAge: 'farewell',
    privationKills: false,
    queenWeakens: false,
    queenDies: false,
    graceScale: 1,
    deathRateScale: 0,
    lastWorkers: 3,
  },
  normal: {
    id: 'normal',
    consumptionScale: 1,
    oldAge: 'death',
    privationKills: true,
    queenWeakens: true,
    queenDies: false,
    graceScale: 1,
    deathRateScale: 1,
    lastWorkers: 3,
  },
  realistic: {
    id: 'realistic',
    consumptionScale: 1,
    oldAge: 'death',
    privationKills: true,
    queenWeakens: true,
    queenDies: true,
    graceScale: 0.5,
    deathRateScale: 1.5,
    lastWorkers: 0,
  },
} as const;

/** A new game's mode unless the player picks another; an older save's, too. */
export const DEFAULT_DIFFICULTY = 'normal';
