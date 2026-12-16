import { LABOR_BALANCE } from './labor';

/**
 * The player's directives (M1-08, ADR-0026): how the colony's outside work is split, and
 * the marks on the garden. Percent, millimetres, navigation step costs.
 */
export const DIRECTIVES_BALANCE = {
  /** The split a new colony starts with: the whole colony's (M2-07f, ADR-0046). */
  defaultShares: LABOR_BALANCE.crew,
  /**
   * The player's rally (MS-05, ADR-0063; the owner's choices): its ants keep to a circle around
   * the place, and go home after an hour of the garden's time at the latest.
   */
  rally: {
    radiusMm: 25,
    lastsMs: 60 * 60_000,
    /** A click this near a piece of food means the food (mm). */
    foodReachMm: 12,
    /** The number of ants a plan starts at, if so many are free. */
    startCount: 15,
  },
  marks: {
    /** A mark's radius, smallest and largest (mm). */
    radiusMm: [15, 60] as const,
    /** The radius a mark gets from the panel. */
    defaultRadiusMm: 30,
    /** The most marks the garden holds at once. */
    maxMarks: 8,
    /**
     * An avoid mark keeps this far from the entrance (its edge from the entrance's centre),
     * so the player cannot shut the nest in.
     */
    entranceClearMm: 40,
    /**
     * Walking a cell inside an avoid mark costs this much more than its step (a straight step
     * costs 10): the ants go round unless the way round is more than about five times longer.
     */
    avoidStepCost: 40,
  },
} as const;
