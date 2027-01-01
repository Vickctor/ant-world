/**
 * The colony's waste (M1-10, ADR-0028), in milligrams and biological days. What the ants
 * cannot eat of the food they bring in, and the protein that spoils, lies in the nest's store
 * chamber until the cleaners carry it out onto the midden.
 */
export const WASTE_BALANCE = {
  spoilage: {
    /** Sugar keeps; protein (dead insects, seeds) rots. */
    spoils: ['protein'],
    /**
     * Half of the protein above a full meter spoils in this many biological days (estimate:
     * insect remains rot within a few days in a moist nest).
     */
    halfLifeBioDays: 2,
    /** A mg of spoiled protein leaves this much waste. */
    wastePerMg: 1,
  },
  /**
   * Carrying the waste into its own chamber (M8-24, estimate): forty workers set the waste of a
   * dirty nest of a hundred ants apart in a biological hour, some three minutes of the game: a
   * few times faster than the cleaners take it out.
   */
  sorting: { mgPerWorkerBioHour: 1, mostWorkers: 40 },
  /**
   * The cleanliness meter is empty with this much waste in the nest per ant (estimate: about
   * the remains of one fly for every two or three workers).
   */
  dirtyMgPerAnt: 0.4,
  /** The debug panel's button puts this much waste into the nest. */
  debugAddMg: 2,
  /** The midden on the garden (view): one piece of waste shows per this many mg, at most this many. */
  midden: { mgPerPiece: 0.25, maxPieces: 120 },
} as const;
