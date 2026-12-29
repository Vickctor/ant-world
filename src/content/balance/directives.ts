import { LABOR_BALANCE } from './labor';

/**
 * The player's directives (M1-08, ADR-0026): how the colony's outside work is split, and
 * the marks on the garden. Percent, millimetres, navigation step costs.
 */
export const DIRECTIVES_BALANCE = {
  /** The split a new colony starts with: the whole colony's (M2-07f, ADR-0046). */
  defaultShares: LABOR_BALANCE.crew,
  /**
   * The split of a colony starting in fresh soil (M3-04, ADR-0077; the owner's choice): more
   * diggers, from the reserve, so two or three of its ten workers dig its first brood chamber.
   */
  freshShares: { ...LABOR_BALANCE.crew, dig: 25, reserve: 5 },
  /**
   * The player's squads (MS-05b, ADR-0064; the owner's choices): so many at a time, and their
   * ants keep to a circle around the place.
   */
  squads: {
    most: 3,
    radiusMm: 25,
    /** A click this near a piece of food means the food (mm). */
    foodReachMm: 12,
    /** The number of ants a plan starts at, if so many are free. */
    startCount: 15,
    /**
     * A hunt short of free ants borrows of the outside workers (M8-15, ADR-0159): at most this
     * share of them at a time, and a squad with no hunt or food to fetch gives them back after
     * this long (motion time). The game's own numbers.
     */
    lentShare: 0.5,
    lentMs: 120_000,
  },
  /**
   * The player's pheromone trails (MS-06, ADR-0070; the owner's choices): so many at a time,
   * each from the nest entrance, laid by up to three free ants.
   */
  trails: {
    most: 3,
    layers: 3,
    spacingMm: 20,
    lengthMm: [60, 900] as const,
    /** The most points a drawn line may have. */
    mostDrawn: 512,
    /** One ant's laying: alone a weak trail (0.45), the three of them a strong one (0.83). */
    laidShare: 0.45,
    /**
     * A loaded ant's passing (estimate): five loads an hour keep a trail at about half its
     * strength, twenty at four fifths.
     */
    passShare: 0.22,
    /** The mean lifetime of a Lasius niger trail, 47 min (Beckers et al. 1992). */
    lifeMs: 47 * 60_000,
    /** In rain it washes off within about twenty minutes (estimate). */
    rainLifeMs: 8 * 60_000,
    goneAt: 0.07,
    /**
     * Ants that know the way walk 25% faster on a trail (Lasius niger; Czaczkes et al. 2011).
     * Here every ant on it does (simplification).
     */
    speedGain: 0.25,
    /** Jobs at the end of the strongest trail are wanted twice as much (estimate). */
    pull: 1,
    endReachMm: 60,
    /** The trail's cells reach this far from its line (mm). */
    halfWidthMm: 6,
    /**
     * Off the trails a step costs this much more while there is one (a straight step costs 10, a
     * diagonal 14): a trail 30% longer than the straight way is still taken from any side.
     */
    offTrailStepCost: 6,
    detour: 1.3,
    /**
     * The roof of soil over a trail (M8-02, ADR-0146; estimates): a pellet a mm, so 30 cm takes a
     * few builders an hour or two; under it the smell keeps at least this strong.
     */
    roof: { pelletsPerMm: 1, keptAt: 0.4 },
  },
  /**
   * The guard posts (MS-10, ADR-0071). The owner chose the even share and the eight guards a
   * spider fears; the distances are the game's own.
   */
  guards: {
    most: 3,
    radiusMm: 25,
    alertMm: 100,
    strong: 8,
    leashMm: 220,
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
