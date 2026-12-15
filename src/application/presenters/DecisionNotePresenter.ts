import {
  NOTE_OCCASIONS,
  type NoteOccasion,
  type NoteOption,
  optionsFor,
} from '@domain/notes/NoteOption';
import { type OccasionLimits, occasionFacts, occasionState } from '../notes/noteOccasions';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** A decision note on screen: what it is about, and the answers it offers. */
export interface DecisionNote {
  /** Its own key: a new note is a new card. */
  readonly key: number;
  readonly occasion: NoteOccasion;
  readonly options: readonly NoteOption[];
}

export interface DecisionNoteViewModel {
  readonly note: DecisionNote | null;
  /** How long a note waits for an answer (real ms), for its fading. */
  readonly showMs: number;
}

/** When notes come and go (content/balance/notes.ts). */
export interface NoteTiming {
  /** A note goes unanswered after this long (real time, ms). */
  readonly showMs: number;
  /** At least this much garden time from one note to the next (ms). */
  readonly gapMs: number;
}

/** What may hold the journal back: the notes switched off, a catch-up or a page in front. */
export interface NoteQuiet {
  readonly notesOn: boolean;
  /** A catch-up runs, or the absence's summary is open. */
  readonly busy: boolean;
}

/**
 * The journal's decision notes (M2-06b, ADR-0034, ADR-0039): when rain is coming, the larvae
 * want protein or the nest is dirty, a quiet note under the colony's card offers two or
 * three answers. An answer sends `ChooseNote`, and the model shifts the directives until the
 * occasion is over; no answer, and after two minutes the note goes and nothing changes.
 *
 * At most one note at a time, none while a shift runs, at least an hour of garden time from
 * one to the next; an occasion asks once, and again only after it was over. Notes are the
 * view's, not the model's: they come only in live play, never while an absence is caught up,
 * and a reload forgets them.
 */
export class DecisionNotePresenter extends Presenter<DecisionNoteViewModel> {
  readonly #port: SimulationPort;
  readonly #limits: OccasionLimits;
  readonly #timing: NoteTiming;
  readonly #quiet: NoteQuiet;
  readonly #asked = new Set<NoteOccasion>();
  #open: { readonly note: DecisionNote; readonly at: number } | null = null;
  #lastAt = Number.NEGATIVE_INFINITY;
  #nextKey = 1;

  constructor(port: SimulationPort, limits: OccasionLimits, timing: NoteTiming, quiet: NoteQuiet) {
    super({ note: null, showMs: timing.showMs });
    this.#port = port;
    this.#limits = limits;
    this.#timing = timing;
    this.#quiet = quiet;
  }

  /** The player chose `option`: the model shifts the directives, and the note goes. */
  choose(option: NoteOption): void {
    if (!this.#open?.note.options.includes(option)) return;
    this.#port.send({ type: 'ChooseNote', option });
    this.dismiss();
  }

  /** The note goes, unanswered: nothing changes. */
  dismiss(): void {
    this.#open = null;
    this.refresh();
  }

  protected compute(previous: DecisionNoteViewModel): DecisionNoteViewModel {
    const facts = occasionFacts(this.#port);
    const time = this.#port.query({ type: 'Time' });
    const shift = this.#port.query({ type: 'Directives' })?.shift ?? null;
    const states = new Map<NoteOccasion, ReturnType<typeof occasionState>>();
    for (const occasion of NOTE_OCCASIONS) {
      const state = facts ? occasionState(occasion, facts, this.#limits) : 'over';
      states.set(occasion, state);
      if (state === 'over') this.#asked.delete(occasion);
    }
    const open = this.#open;
    if (
      open &&
      (time.wallMs - open.at >= this.#timing.showMs ||
        states.get(open.note.occasion) === 'over' ||
        !this.#quiet.notesOn)
    ) {
      this.#open = null;
    }
    if (!this.#open && shift === null && this.#mayAsk(time.worldMs)) {
      this.#ask(states, time);
    }
    const note = this.#open?.note ?? null;
    return note === previous.note ? previous : { note, showMs: this.#timing.showMs };
  }

  #mayAsk(worldMs: number): boolean {
    return this.#quiet.notesOn && !this.#quiet.busy && worldMs - this.#lastAt >= this.#timing.gapMs;
  }

  /** Opens a note on the first occasion that holds and has not asked yet. */
  #ask(
    states: ReadonlyMap<NoteOccasion, string>,
    time: { readonly wallMs: number; readonly worldMs: number },
  ): void {
    for (const occasion of NOTE_OCCASIONS) {
      if (states.get(occasion) !== 'holds' || this.#asked.has(occasion)) continue;
      this.#asked.add(occasion);
      this.#lastAt = time.worldMs;
      const note = { key: this.#nextKey++, occasion, options: optionsFor(occasion) };
      this.#open = { note, at: time.wallMs };
      return;
    }
  }
}
