import type { Hashable, StateHasher } from '../core/StateHasher';

/** The colony's record as plain data, for the save (schema 15). */
export interface SavedRecord {
  /** The most workers it ever had at once. */
  readonly peakWorkers: number;
  /** How many workers hatched in the game. */
  readonly hatched: number;
}

/**
 * The colony's life in two numbers (M2-06, ADR-0038), for the closing page when it dies out:
 * the most workers it had at once, and how many of its workers hatched in the game.
 */
export class ColonyRecord implements Hashable {
  #peakWorkers: number;
  #hatched: number;

  constructor(saved: SavedRecord) {
    if (!Number.isInteger(saved.peakWorkers) || saved.peakWorkers < 0) {
      throw new RangeError(`Bad peak of workers: ${saved.peakWorkers}`);
    }
    if (!Number.isInteger(saved.hatched) || saved.hatched < 0) {
      throw new RangeError(`Bad count of hatched workers: ${saved.hatched}`);
    }
    this.#peakWorkers = saved.peakWorkers;
    this.#hatched = saved.hatched;
  }

  get peakWorkers(): number {
    return this.#peakWorkers;
  }

  get hatched(): number {
    return this.#hatched;
  }

  /** A worker hatched; the colony now has `workers`. */
  hatch(workers: number): void {
    this.#hatched++;
    this.see(workers);
  }

  /** The colony has `workers` now. */
  see(workers: number): void {
    if (workers > this.#peakWorkers) this.#peakWorkers = workers;
  }

  data(): SavedRecord {
    return { peakWorkers: this.#peakWorkers, hatched: this.#hatched };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#peakWorkers).uint32(this.#hatched);
  }
}
