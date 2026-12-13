/**
 * The player's directives (M1-08, ADR-0026): how the colony's outside work is split, and
 * the marks on the garden. Percent, millimetres, navigation step costs.
 */
export const DIRECTIVES_BALANCE = {
  /**
   * The split a new colony starts with: foraging and tending even, so the ants' own choices
   * decide, and a fifth for cleaning (M1-10), which needs few hands.
   */
  defaultShares: { forage: 40, tend: 40, clean: 20 },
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
