import { type SightingId, WATCHED_ANIMALS, WATCHED_SCENES } from '@domain/progress/Sighting';
import type { SightingsInfo } from '../queries/journalTaskAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import type { NoticeQuiet } from './StampNoticePresenter';
import type { Words } from './Words';

/** One place of the journal's page: what is there to be seen, and when it was. */
export interface SightingPlace {
  readonly id: SightingId;
  /** The garden's time (to the minute); null while it is only to be guessed at. */
  readonly worldMs: number | null;
  /** The player has not read about it yet. */
  readonly fresh: boolean;
}

export interface SightingsViewModel {
  readonly animals: readonly SightingPlace[];
  readonly scenes: readonly SightingPlace[];
  readonly made: number;
  readonly total: number;
  readonly unseen: number;
  /** The kid mode tells of them more simply. */
  readonly simple: boolean;
  /** The colony's first day (garden ms), for the days counted. */
  readonly sinceWorldMs: number | null;
  /** The quiet note on the latest one, for a while. */
  readonly notice: { readonly id: SightingId; readonly key: number } | null;
  /** How long the note stays (real ms), for its fading. */
  readonly showMs: number;
}

const NONE: SightingsViewModel = {
  ...{ animals: [], scenes: [], made: 0, total: 0, unseen: 0, notice: null },
  ...{ simple: false, sinceWorldMs: null, showMs: 0 },
};

/**
 * The journal's page of the animals and scenes watched (MV-06, ADR-0177). The garden's view tells
 * it what the player has just had before their eyes; it passes on what is new to the model, and
 * shows a quiet note.
 */
export class SightingsPresenter extends Presenter<SightingsViewModel> {
  readonly #port: SimulationPort;
  readonly #words: Words;
  readonly #noteMs: number;
  readonly #quiet: NoticeQuiet;
  /** Told the model already; it answers only at its next step. */
  readonly #sent = new Set<SightingId>();
  #info: SightingsInfo | null = null;
  #told: number;
  #notice: { readonly id: SightingId; readonly key: number; readonly at: number } | null = null;

  constructor(port: SimulationPort, noteMs: number, quiet: NoticeQuiet, words: Words) {
    super(NONE);
    this.#port = port;
    this.#words = words;
    this.#noteMs = noteMs;
    this.#quiet = quiet;
    this.#told = port.query({ type: 'Sightings' })?.made.length ?? 0;
  }

  /** Whether the player has seen it before. */
  has(id: SightingId): boolean {
    if (this.#sent.has(id)) return true;
    const info = this.#port.query({ type: 'Sightings' });
    // Without a colony there is no journal to write in.
    if (info && !info.made.some((one) => one.id === id)) return false;
    this.#sent.add(id);
    return true;
  }

  /** The player sees it now. */
  note(id: SightingId): void {
    if (this.has(id)) return;
    this.#sent.add(id);
    this.#port.send({ type: 'NoteSighting', id });
  }

  /** The player reads the page. */
  see(): void {
    this.#notice = null;
    if (this.getSnapshot().unseen > 0) this.#port.send({ type: 'SeeSightings' });
    else this.refresh();
  }

  dismiss(): void {
    this.#notice = null;
    this.refresh();
  }

  protected compute(previous: SightingsViewModel): SightingsViewModel {
    const info = this.#port.query({ type: 'Sightings' });
    if (!info) return NONE;
    this.#remind(info);
    const notice = this.#notice && { id: this.#notice.id, key: this.#notice.key };
    if (info === this.#info) {
      return notice?.key === previous.notice?.key ? previous : { ...previous, notice };
    }
    this.#info = info;
    const freshFrom = info.made.length - info.unseen;
    const placeOf = (id: SightingId): SightingPlace => {
      const k = info.made.findIndex((one) => one.id === id);
      return { id, worldMs: info.made[k]?.worldMs ?? null, fresh: k >= freshFrom };
    };
    return {
      animals: WATCHED_ANIMALS.map(placeOf),
      scenes: WATCHED_SCENES.map(placeOf),
      made: info.made.length,
      total: WATCHED_ANIMALS.length + WATCHED_SCENES.length,
      unseen: info.unseen,
      simple: this.#words.simpleWords,
      sinceWorldMs: this.#port.query({ type: 'Stamps' })?.sinceWorldMs ?? null,
      notice,
      showMs: this.#noteMs,
    };
  }

  /** A note on the latest new one; it goes after a while. */
  #remind({ made }: SightingsInfo): void {
    const now = this.#port.query({ type: 'Time' }).wallMs;
    if (this.#notice && now - this.#notice.at >= this.#noteMs) this.#notice = null;
    const last = made.at(-1);
    if (!last || made.length <= this.#told || this.#quiet.busy) return;
    this.#told = made.length;
    this.#notice = { id: last.id, key: made.length, at: now };
  }
}
