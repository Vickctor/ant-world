import type { Hashable, StateHasher } from '../core/StateHasher';
import { isNoteOption, NOTE_OPTIONS, type NoteOption } from './NoteOption';

/** The shift a note's answer set going, as plain data (schema 16). Garden time (ms). */
export interface SavedShift {
  readonly option: NoteOption;
  readonly sinceMs: number;
  /** It ends here at the latest: when its rain begins, or after `maxMs`. */
  readonly untilMs: number;
}

/**
 * The player's directives moved for a while (M2-06b, ADR-0034, ADR-0039): an answer to a
 * decision note shifts the split of the work, sends the reserve out or keeps everyone in,
 * until its occasion is over. Part of the save and the hash; its end is a rule
 * (`ShiftSystem`), the same live and away. The player's own split stays as it was.
 */
export class TemporaryDirectives implements Hashable {
  #shift: SavedShift | null = null;

  constructor(saved: SavedShift | null = null) {
    if (saved) this.start(saved.option, saved.sinceMs, saved.untilMs);
  }

  /** The shift as it was set going; the same object while it lasts. */
  get shift(): SavedShift | null {
    return this.#shift;
  }

  /** A new shift in place of any other. */
  start(option: NoteOption, sinceMs: number, untilMs: number): void {
    if (!isNoteOption(option)) throw new RangeError(`Unknown note option ${String(option)}`);
    if (!Number.isFinite(sinceMs) || !Number.isFinite(untilMs) || !(untilMs > sinceMs)) {
      throw new RangeError(`A shift must end after it begins: ${sinceMs} … ${untilMs}`);
    }
    this.#shift = { option, sinceMs, untilMs };
  }

  /** The shift is over; false when there was none. */
  end(): boolean {
    if (!this.#shift) return false;
    this.#shift = null;
    return true;
  }

  data(): SavedShift | null {
    return this.#shift;
  }

  hashInto(hasher: StateHasher): void {
    const shift = this.#shift;
    hasher.bool(shift !== null);
    if (!shift) return;
    hasher.uint32(NOTE_OPTIONS.indexOf(shift.option)).float64(shift.sinceMs).float64(shift.untilMs);
  }
}
