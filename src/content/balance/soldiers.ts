/**
 * Raising soldiers (M8-01b, ADR-0110): big workers grown from well-fed larvae. The black garden
 * ant has no soldier caste; its workers only differ in size. The numbers are estimates.
 */
export const SOLDIER_BALANCE = {
  /** The share of the level's most soldiers the player's direction asks for. */
  direction: { workers: 0, few: 0.4, many: 1 },
  /** How far through its larval stage it is settled whether a larva grows into a soldier. */
  decideAt: 0.5,
  /** A soldier's larval stage, as a multiple of a worker's (18 → 26 biological days). */
  larvaStage: 26 / 18,
  /** What a soldier's larva eats on its whole way, as a multiple of a worker's. */
  larvaFood: 2,
  /**
   * What holds the colony back from raising as many as asked, as the queen's laying is held
   * back: 1 from `fullAt` up, falling evenly to `floor` at an empty meter. `care`: the share of
   * the nurses wanted that nurse, times 100.
   */
  protein: { floor: 0, fullAt: 60 },
  care: { floor: 0, fullAt: 90 },
  /**
   * A soldier's length against a worker's (estimate): the largest workers of the black garden ant
   * are about a quarter longer than the usual ones, and their heads no bigger for it.
   */
  length: 1.25,
  /** What a grown soldier eats, in workers: about its mass (1.6 times) to the 0.75. */
  appetite: 1.4,
  /** How much more it carries than a worker reared beside it. */
  carryGain: 1.3,
  /** How many workers it counts for in a fight and at a guard post (the owner's choice). */
  fight: 2,
  /** How likely each is to be the one hurt in a fight: a soldier half as likely as a worker. */
  hurtWeight: { worker: 2, soldier: 1 },
} as const;
