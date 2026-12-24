import { ColonyRules } from '../colonyRules/ColonyRules';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { BroodRescue } from '../entrance/BroodRescue';
import { EntranceSeal } from '../entrance/EntranceSeal';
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
 * (`ShiftSystem`), the same live and away. The player's own split stays as it was. The alarm
 * (MS-11, ADR-0067) is one of them too: it calls everyone home, the squads with them; so are
 * the entrance (MS-07) and the rescue of the young (MS-07b).
 */
export class TemporaryDirectives implements Hashable {
  #shift: SavedShift | null = null;
  #alarmUntil: number | null = null;
  /** The nest entrance, open or sealed (MS-07). */
  readonly seal: EntranceSeal;
  /** The young carried down to safety while it lasts (MS-07b). */
  rescue: BroodRescue | null;
  /** The player's „if … then …” rules (M10-11). */
  readonly rules: ColonyRules;

  constructor(
    saved: SavedShift | null = null,
    alarmUntil: number | null = null,
    seal: EntranceSeal = new EntranceSeal(),
    rescue: BroodRescue | null = null,
    rules: ColonyRules = new ColonyRules(),
  ) {
    this.rules = rules;
    this.#alarmUntil = alarmUntil;
    this.seal = seal;
    this.rescue = rescue;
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

  /** Whether anything here goes into the state hash: a shift, or the player's rules. */
  get hashed(): boolean {
    return this.#shift !== null || this.rules.list.length > 0;
  }

  /** Garden time the player's alarm lasts until, or null: everyone stays in (MS-11). */
  get alarmUntil(): number | null {
    return this.#alarmUntil;
  }

  /** Everyone home until garden time `untilMs` at the latest; null calls it off. */
  alarm(untilMs: number | null): void {
    this.#alarmUntil = untilMs;
  }

  data(): SavedShift | null {
    return this.#shift;
  }

  hashInto(hasher: StateHasher): void {
    const shift = this.#shift;
    // Only once there are rules: a game without them hashes as before (M10-11).
    if (this.rules.list.length > 0) this.rules.hashInto(hasher);
    hasher.float64(this.#alarmUntil ?? -1).bool(shift !== null);
    if (!shift) return;
    hasher.uint32(NOTE_OPTIONS.indexOf(shift.option)).float64(shift.sinceMs).float64(shift.untilMs);
  }
}
