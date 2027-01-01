import { GUIDE_TRACKS, type GuideNoteId, type GuideTask, type GuideTrack } from '@content/guide';
import type { GuideController } from '../guide/GuideController';
import type { SceneView } from '../ports/SceneViews';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import type { Words } from './Words';

export type { GuideNoteId, GuideTask };

export interface GuideViewModel {
  /** The open note; null while there is no guide. */
  readonly note: GuideNoteId | null;
  /** Which of how many it is, from 1. */
  readonly number: number;
  readonly count: number;
  /** What it asks for, and whether that is done; null: it is only to be read. */
  readonly task: GuideTask | null;
  readonly done: boolean;
  /** Kid mode: the simpler text. */
  readonly simple: boolean;
}

/** What the guide sees of the screen, apart from the model. */
export interface GuideEyes {
  view(): SceneView | null;
  picked(): number | null;
  /** The speed set, or the pause: another value means the player changed it. */
  pace(): number;
}

const NOTHING: GuideViewModel = {
  ...{ note: null, number: 0, count: 0, task: null, done: false, simple: false },
};

/**
 * The guided introduction on screen (M11-01, ADR-0184): one note of the journal at a time. It
 * picks the track by the game's start, and sees for itself when a note's task is done.
 */
export class GuidePresenter extends Presenter<GuideViewModel> {
  readonly #port: SimulationPort;
  readonly #words: Words;
  readonly #guide: GuideController;
  readonly #eyes: GuideEyes;
  /** The speed when its note was opened; null while another is open. */
  #pace: number | null = null;

  constructor(port: SimulationPort, guide: GuideController, eyes: GuideEyes, words: Words) {
    super(NOTHING);
    this.#port = port;
    this.#words = words;
    this.#guide = guide;
    this.#eyes = eyes;
    this.listen(guide.onChange(() => this.refresh()));
  }

  protected compute(): GuideViewModel {
    const guide = this.#guide;
    if (guide.wanted) {
      const track = this.#track();
      if (track) guide.begin(track);
    }
    const { place, task } = guide;
    if (!place) return NOTHING;
    if (task && !guide.done && this.#sees(task)) guide.did(task);
    const notes = GUIDE_TRACKS[place.track];
    return {
      note: notes[place.note] ?? null,
      ...{ number: place.note + 1, count: notes.length },
      ...{ task, done: guide.done },
      simple: this.#words.simpleWords,
    };
  }

  /** How the game started; null before its clock runs. */
  #track(): GuideTrack | null {
    const season = this.#port.query({ type: 'Season' });
    if (!season) return null;
    const { phase } = this.#port.query({ type: 'Time' });
    return phase === 'established' ? season.season : 'founding';
  }

  /** What can be seen without the player's telling: the view, the pick, the speed, the colony. */
  #sees(task: GuideTask): boolean {
    const eyes = this.#eyes;
    const pace = this.#pace;
    this.#pace = task === 'changeSpeed' ? (pace ?? eyes.pace()) : null;
    switch (task) {
      case 'seeNest':
        return eyes.view() === 'slice';
      case 'seeForest':
        return eyes.view() === 'garden';
      case 'pickAnt':
        return eyes.picked() !== null;
      case 'changeSpeed':
        return pace !== null && pace !== eyes.pace();
      case 'hatch':
        return (this.#port.query({ type: 'Labor' })?.workers ?? 0) > 0;
      default:
        return false;
    }
  }
}
