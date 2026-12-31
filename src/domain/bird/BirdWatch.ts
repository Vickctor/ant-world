import type { Hashable, StateHasher } from '../core/StateHasher';

/** What the save holds of the birds (schema 77, MV-02); the visits themselves follow from the seed. */
export interface SavedBirdWatch {
  /** Garden time up to which their pecks have been reckoned with; null before the first step. */
  readonly seenTo: number | null;
  /** The last visit that hunted the ants, and how many it reached; null before the first. */
  readonly visit: number | null;
  readonly caught: number;
}

/** How far the birds' visits have been lived through, and what the last hungry one took. */
export class BirdWatch implements Hashable {
  seenTo: number | null;
  #visit: number | null;
  #caught: number;

  constructor(saved: SavedBirdWatch = { seenTo: null, visit: null, caught: 0 }) {
    this.seenTo = saved.seenTo;
    this.#visit = saved.visit;
    this.#caught = saved.caught;
  }

  /** The ants visit `id` has reached. */
  caughtBy(id: number): number {
    return this.#visit === id ? this.#caught : 0;
  }

  reached(id: number): void {
    this.#caught = this.caughtBy(id) + 1;
    this.#visit = id;
  }

  data(): SavedBirdWatch {
    return { seenTo: this.seenTo, visit: this.#visit, caught: this.#caught };
  }

  /** Whether any ant was ever reached: before that a game hashes as one without birds. */
  get stirred(): boolean {
    return this.#visit !== null;
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.seenTo ?? 0)
      .float64(this.#visit ?? 0)
      .uint32(this.#caught);
  }
}
