import type { Hashable, StateHasher } from '../core/StateHasher';
import { MS_PER_MINUTE } from '../core/units';
import type { Sighting, SightingId } from './Sighting';

/** The sightings as plain data, for the save (schema 80). */
export interface SavedSightings {
  /** In the order they were made. */
  readonly made: readonly Sighting[];
  /** The first this many of them the player has read in the journal. */
  readonly seen: number;
}

export const NO_SIGHTINGS: SavedSightings = { made: [], seen: 0 };

/**
 * The animals and scenes the player has watched (MV-06, ADR-0177), and how many of them they have
 * read about. Nothing in the colony follows from it.
 */
export class SightingLog implements Hashable {
  readonly #made: Sighting[];
  #seen: number;

  constructor({ made, seen }: SavedSightings = NO_SIGHTINGS) {
    this.#made = [...made];
    if (new Set(made.map(({ id }) => id)).size !== made.length) {
      throw new RangeError('A sighting made twice');
    }
    if (!Number.isInteger(seen) || seen < 0 || seen > made.length) {
      throw new RangeError(`Bad count of read sightings: ${seen}`);
    }
    this.#seen = seen;
  }

  /** In the order they were made. */
  get made(): readonly Sighting[] {
    return this.#made;
  }

  get unseen(): number {
    return this.#made.length - this.#seen;
  }

  has(id: SightingId): boolean {
    return this.#made.some((one) => one.id === id);
  }

  /** The player sees `id` at `worldMs`; kept to the minute, as the stamps are. */
  make(id: SightingId, worldMs: number): void {
    if (this.has(id)) return;
    this.#made.push({ id, worldMs: Math.floor(worldMs / MS_PER_MINUTE) * MS_PER_MINUTE });
  }

  /** The player has read the page. */
  see(): void {
    this.#seen = this.#made.length;
  }

  data(): SavedSightings {
    return { made: this.#made.map((one) => ({ ...one })), seen: this.#seen };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#made.length).uint32(this.#seen);
    for (const { id, worldMs } of this.#made) hasher.string(id).float64(worldMs);
  }
}
