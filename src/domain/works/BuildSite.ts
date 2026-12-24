import type { EventSink } from '../core/DomainEvent';

/** A place in the garden (mm), filled in place. */
export interface SpotOut {
  x: number;
  z: number;
}

/**
 * Something the diggers build of the mound's soil in the garden (M8, ADR-0146): it wants so many
 * pellets, one after the other, and stands once it has them.
 */
export interface BuildSite {
  /** Which one it is: what a builder keeps in mind (its `item`), the same after loading. */
  readonly key: number;
  /** The pellets it still wants; 0 once it stands. */
  readonly missing: number;
  /** Where the pellet `ahead` of the next one goes, into `out`. */
  spot(ahead: number, out: SpotOut): void;
  /** Puts `pellets` on. */
  add(pellets: number, events: EventSink): void;
}

/** What the colony builds, in the order it is built. */
export interface BuildSites {
  /** The one built now, or null. Asked on the tick path. */
  next(): BuildSite | null;
  byKey(key: number): BuildSite | null;
}
