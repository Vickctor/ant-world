import type { EventSink } from '../core/DomainEvent';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { MS_PER_MINUTE } from '../core/units';
import type { MadeObservation, ObservationId } from './Observation';

/** One place for an open observation. */
export interface ObservationSlot {
  /** The observation open here, or null while the place waits. */
  readonly id: ObservationId | null;
  /** The garden day (local days since 1970) from which an empty place is dealt anew. */
  readonly fromDay: number;
}

/** The observations as plain data, for the save (schema 18). */
export interface SavedObservations {
  /** The open places; none before the first deal. */
  readonly slots: readonly ObservationSlot[];
  /** In the order they were made. */
  readonly made: readonly MadeObservation[];
  /** The first this many of them the player has read in the journal. */
  readonly seen: number;
  /** The garden day the player last asked for another observation; null if never. */
  readonly swapDay: number | null;
}

/** No observation dealt or made yet: a colony's first deal comes at its next step. */
export const NO_OBSERVATIONS: SavedObservations = { slots: [], made: [], seen: 0, swapDay: null };

/**
 * The colony's observations (M2-07b, ADR-0042): the open places, which the player has made
 * and when, how many of them were read, and the day of the last swap. Model state: it is
 * saved and hashed, and a command changes it at a tick's boundary.
 */
export class ObservationLog implements Hashable {
  readonly #slots: ObservationSlot[];
  readonly #made: MadeObservation[];
  readonly #has = new Set<ObservationId>();
  #seen: number;
  #swapDay: number | null;

  constructor(saved: SavedObservations | null, places: number) {
    this.#slots = saved && saved.slots.length > 0 ? saved.slots.map((slot) => ({ ...slot })) : [];
    while (this.#slots.length < places) this.#slots.push({ id: null, fromDay: 0 });
    this.#made = saved ? saved.made.map((made) => ({ ...made })) : [];
    for (const made of this.#made) {
      if (this.#has.has(made.id)) throw new RangeError(`Observation made twice: ${made.id}`);
      this.#has.add(made.id);
    }
    const seen = saved?.seen ?? 0;
    if (!Number.isInteger(seen) || seen < 0 || seen > this.#made.length) {
      throw new RangeError(`Bad count of read observations: ${seen}`);
    }
    this.#seen = seen;
    this.#swapDay = saved?.swapDay ?? null;
  }

  get slots(): readonly ObservationSlot[] {
    return this.#slots;
  }

  /** In the order they were made. */
  get made(): readonly MadeObservation[] {
    return this.#made;
  }

  /** How many made observations the player has not read yet. */
  get unseen(): number {
    return this.#made.length - this.#seen;
  }

  get swapDay(): number | null {
    return this.#swapDay;
  }

  /** Made already. */
  has(id: ObservationId): boolean {
    return this.#has.has(id);
  }

  /** Open in one of the places. */
  isOpen(id: ObservationId): boolean {
    return this.slotOf(id) >= 0;
  }

  /** The place `id` is open in, or −1. */
  slotOf(id: ObservationId): number {
    for (let k = 0; k < this.#slots.length; k++) if (this.#slots[k]?.id === id) return k;
    return -1;
  }

  /** Opens `id` in empty place `slot`. */
  open(slot: number, id: ObservationId): void {
    const place = this.#place(slot);
    if (place.id !== null) throw new RangeError(`Place ${slot} is not empty`);
    this.#slots[slot] = { id, fromDay: place.fromDay };
  }

  /**
   * The player made the observation open in `slot` at `worldMs` on garden day `day`: it is kept
   * (the time to the minute, as a stamp's), and the place waits for the next day.
   */
  make(slot: number, worldMs: number, day: number, events: EventSink, antId: number): void {
    const id = this.#place(slot).id;
    if (id === null) throw new RangeError(`Place ${slot} is empty`);
    this.#slots[slot] = { id: null, fromDay: day + 1 };
    this.#has.add(id);
    this.#made.push({ id, worldMs: Math.floor(worldMs / MS_PER_MINUTE) * MS_PER_MINUTE });
    events.emit({ type: 'ObservationMade', id, antId });
  }

  /** The player swapped place `slot`'s observation for `id` on garden day `day`. */
  swap(slot: number, id: ObservationId, day: number): void {
    const place = this.#place(slot);
    this.#slots[slot] = { id, fromDay: place.fromDay };
    this.#swapDay = day;
  }

  /** The player has read the made observations. Returns whether that changed anything. */
  see(): boolean {
    if (this.#seen === this.#made.length) return false;
    this.#seen = this.#made.length;
    return true;
  }

  data(): SavedObservations {
    return {
      slots: this.#slots.map((slot) => ({ ...slot })),
      made: this.#made.map((made) => ({ ...made })),
      seen: this.#seen,
      swapDay: this.#swapDay,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#slots.length);
    for (const slot of this.#slots) hasher.string(slot.id ?? '').float64(slot.fromDay);
    hasher.uint32(this.#made.length);
    for (const made of this.#made) hasher.string(made.id).float64(made.worldMs);
    hasher.uint32(this.#seen).float64(this.#swapDay ?? -1);
  }

  #place(slot: number): ObservationSlot {
    const place = this.#slots[slot];
    if (!place) throw new RangeError(`No observation place ${slot}`);
    return place;
  }
}
