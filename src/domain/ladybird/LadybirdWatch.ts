import type { Hashable, StateHasher } from '../core/StateHasher';

/** A grown ladybird on a plant's aphids (MV-04, ADR-0175), as plain data; times are the garden's. */
export interface SavedLadybird {
  readonly id: number;
  /** The plant it came to, by its index in the blueprint. */
  readonly plant: number;
  readonly from: number;
  readonly until: number;
  /** The aphids it went for so far, and those it ate. */
  readonly bites: number;
  readonly eaten: number;
}

export interface SavedLadybirdWatch {
  /** The last slot of the garden's time drawn; null before the first step. */
  readonly slot: number | null;
  readonly nextId: number;
  readonly guest: SavedLadybird | null;
}

export const NO_LADYBIRDS: SavedLadybirdWatch = { slot: null, nextId: 1, guest: null };

/** The ladybird here now, and up to when the days have been drawn. */
export class LadybirdWatch implements Hashable {
  slot: number | null;
  nextId: number;
  /** Replaced whole when it changes. */
  guest: SavedLadybird | null;

  constructor(saved: SavedLadybirdWatch = NO_LADYBIRDS) {
    this.slot = saved.slot;
    this.nextId = saved.nextId;
    this.guest = saved.guest;
  }

  /** Whether one ever came: before that a game hashes as one without them. */
  get stirred(): boolean {
    return this.nextId > 1;
  }

  data(): SavedLadybirdWatch {
    return { slot: this.slot, nextId: this.nextId, guest: this.guest };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.slot ?? -1).uint32(this.nextId);
    if (!this.guest) return;
    const { id, plant, from, until, bites, eaten } = this.guest;
    hasher.uint32(id).uint32(plant).float64(from).float64(until).uint32(bites).uint32(eaten);
  }
}
