import { GUIDE_TASKS, GUIDE_TRACKS, type GuideTask, type GuideTrack } from '@content/guide';
import type { Command } from '@domain/sim/Command';
import { Controller } from '../controllers/Controller';
import type { GuideProgress } from '../ports/SettingsStore';

/** Where the guide's place is kept: the device's settings. */
export interface GuideKeeper {
  readonly guide: GuideProgress | null;
  readonly guideSeen: boolean;
  setGuide(guide: GuideProgress | null, seen: boolean): void;
}

/** The player's orders that do what a note asks. */
const BY_COMMAND: Partial<Record<Command['type'], GuideTask>> = {
  AssignWorkers: 'assign',
  MarkChamber: 'dig',
};

/**
 * The guided introduction's place (M11-01): which note is open, and whether what it asks is
 * done. It belongs to the device, like the settings: a colony's save knows nothing of it.
 */
export class GuideController extends Controller {
  readonly #keeper: GuideKeeper;
  /** The guide is to begin as soon as the game knows its season. */
  #wanted = false;
  #done = false;

  constructor(keeper: GuideKeeper) {
    super();
    this.#keeper = keeper;
  }

  get place(): GuideProgress | null {
    return this.#keeper.guide;
  }

  get wanted(): boolean {
    return this.#wanted;
  }

  /** The open note's task is done. */
  get done(): boolean {
    return this.#done;
  }

  /** What the open note asks for; null without one, or when it is only to be read. */
  get task(): GuideTask | null {
    const { place } = this;
    const note = place && GUIDE_TRACKS[place.track][place.note];
    return note ? GUIDE_TASKS[note] : null;
  }

  /** A new colony: a player who has not had the guide gets it; one who has is left alone. */
  greet(): void {
    this.#keeper.setGuide(null, this.#keeper.guideSeen);
    if (!this.#keeper.guideSeen) this.ask();
  }

  /** The guide from its beginning, on the player's wish too. */
  ask(): void {
    this.#wanted = true;
    this.changed();
  }

  begin(track: GuideTrack): void {
    this.#wanted = false;
    this.#open({ track, note: 0 });
  }

  next(): void {
    const { place } = this;
    if (!place) return;
    const note = place.note + 1;
    if (note < GUIDE_TRACKS[place.track].length) this.#open({ ...place, note });
    else this.leave();
  }

  back(): void {
    const { place } = this;
    if (place && place.note > 0) this.#open({ ...place, note: place.note - 1 });
  }

  /** Puts the guide away for good; the settings can bring it back. */
  leave(): void {
    this.#wanted = false;
    this.#done = false;
    this.#keeper.setGuide(null, true);
    this.changed();
  }

  /** The player did `task`, or it came to be. */
  did(task: GuideTask): void {
    if (this.#done || task !== this.task) return;
    this.#done = true;
    this.changed();
  }

  /** An order of the player's went out. */
  readonly sent = (command: Command): void => {
    if (command.type === 'MarkSurface') {
      if (command.kind === 'gather') this.did('gather');
      return;
    }
    const task = BY_COMMAND[command.type];
    if (task) this.did(task);
  };

  #open(place: GuideProgress): void {
    this.#done = false;
    this.#keeper.setGuide(place, this.#keeper.guideSeen);
    this.changed();
  }
}
