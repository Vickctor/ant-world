import type { Hashable, StateHasher } from '../core/StateHasher';
import type { AbsenceRecord } from './AbsenceRecord';

/** The chronicle as plain data, for the save (schema 15). */
export interface SavedChronicle {
  readonly lastAbsence: AbsenceRecord | null;
}

/**
 * The colony's own journal (M2-06, ADR-0038): for now the summary of the latest absence, kept
 * until the next one worth a summary, so the player can read it again. The field journal of
 * M2-07 joins it.
 */
export class Chronicle implements Hashable {
  #lastAbsence: AbsenceRecord | null;

  constructor(saved: SavedChronicle | null = null) {
    this.#lastAbsence = saved?.lastAbsence ?? null;
  }

  get lastAbsence(): AbsenceRecord | null {
    return this.#lastAbsence;
  }

  /** A long absence has been caught up: its summary replaces the last one. */
  recordAbsence(record: AbsenceRecord): void {
    this.#lastAbsence = record;
  }

  /** The player closed the summary's page. Returns whether that changed anything. */
  seeAbsence(): boolean {
    const last = this.#lastAbsence;
    if (!last || last.seen) return false;
    this.#lastAbsence = { ...last, seen: true };
    return true;
  }

  data(): SavedChronicle {
    return { lastAbsence: this.#lastAbsence };
  }

  hashInto(hasher: StateHasher): void {
    const last = this.#lastAbsence;
    hasher.bool(last !== null);
    if (!last) return;
    hasher
      .float64(last.fromWall)
      .float64(last.toWall)
      .float64(last.restedMs)
      .uint32(last.hatched)
      .uint32(last.foodUsed)
      .bool(last.ended)
      .bool(last.seen)
      .uint32(last.stamps.length);
  }
}
