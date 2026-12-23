/** A place one of the forest's small animals keeps to (M7-04): a blossom, or a damp spot (mm). */
export interface Home {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Its plant's seed: who lives here, and what it looks like. */
  readonly seed: number;
}

/** The homes of a piece of the forest, collected as its undergrowth is drawn. */
export interface Homes {
  /** The flower clumps' tallest blossoms. */
  readonly flowers: Home[];
  /** Moss and mushrooms, on the ground. */
  readonly damp: Home[];
}

export const noHomes = (): Homes => ({ flowers: [], damp: [] });
