import type { SimulationPort } from '../SimulationPort';
import type { WebInfo } from '../webInfo';
import type { NoteQuiet } from './DecisionNotePresenter';
import { Presenter } from './Presenter';

export const WEB_ANSWERS = ['avoid', 'tear'] as const;
/** What the player can do about the web: lead the ants round it, or have a squad tear it down. */
export type WebAnswer = (typeof WEB_ANSWERS)[number];

/** A web stands across the ants' way. */
export interface WebCard {
  readonly caught: number;
  /** What is still to be done; empty with the journal's questions switched off. */
  readonly answers: readonly WebAnswer[];
}

/** How it ended, told for a while. */
export interface WebNews {
  readonly torn: boolean;
  readonly caught: number;
  /** Whether those caught died; where nobody dies they got away with a fright. */
  readonly killed: boolean;
}

export interface WebViewModel {
  readonly card: WebCard | null;
  /** How far a squad or a post is with tearing it down (percent); null while nobody does. */
  readonly tearing: number | null;
  readonly news: WebNews | null;
}

export interface WebRules {
  /** How long the news stays (real ms). */
  readonly toldMs: number;
  readonly markMm: number;
  readonly mostMarks: number;
  readonly mostSquads: number;
  /** A new squad's ants, and the fewest that can tear it down. */
  readonly squadAnts: number;
  readonly fewest: number;
  /** A squad or a post this near is at it (mm). */
  readonly nearMm: number;
}

const NOTHING: WebViewModel = { card: null, tearing: null, news: null };

/**
 * The web spider on screen (M7-06, ADR-0130): the card offers the way round it and a squad to
 * tear it down, each at once; it goes when it is put away, or once the ants are safe. Then the
 * tearing is told while it goes on, and how it ended.
 */
export class WebPresenter extends Presenter<WebViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: WebRules;
  readonly #quiet: NoteQuiet;
  readonly #stop: () => void;
  /** The web whose card the player put away. */
  #dismissed: number | null = null;
  #news: { readonly news: WebNews; readonly at: number } | null = null;

  constructor(port: SimulationPort, rules: WebRules, quiet: NoteQuiet) {
    super(NOTHING);
    this.#port = port;
    this.#rules = rules;
    this.#quiet = quiet;
    this.#stop = port.on('WebGone', ({ torn, caught, killed }) => {
      this.#news = { news: { torn, caught, killed }, at: port.query({ type: 'Time' }).wallMs };
    });
  }

  dispose(): void {
    this.#stop();
  }

  answer(answer: WebAnswer): void {
    const web = this.#port.query({ type: 'Web' });
    if (!web || !this.#answers(web).includes(answer)) return;
    const { x, z } = web;
    if (answer === 'avoid') {
      const { markMm: radiusMm } = this.#rules;
      this.#port.send({ type: 'MarkSurface', kind: 'avoid', x, z, radiusMm });
    } else {
      const free = this.#port.query({ type: 'Squads' })?.free ?? 0;
      const count = Math.min(free, this.#rules.squadAnts);
      this.#port.send({ type: 'FormSquad', x, z, count, foodId: null, preyId: null });
    }
    this.refresh();
  }

  dismiss(): void {
    this.#dismissed = this.#port.query({ type: 'Web' })?.id ?? null;
    this.refresh();
  }

  protected compute(): WebViewModel {
    const { wallMs } = this.#port.query({ type: 'Time' });
    if (this.#news && wallMs - this.#news.at >= this.#rules.toldMs) this.#news = null;
    const news = this.#news?.news ?? null;
    const web = this.#port.query({ type: 'Web' });
    if (!web) return { card: null, tearing: null, news };
    const sent = this.#sent(web);
    if (sent && web.torn > 0) return { card: null, tearing: Math.round(web.torn * 100), news };
    const settled = web.avoided || sent || web.id === this.#dismissed;
    if (settled || this.#quiet.busy) return { card: null, tearing: null, news };
    const answers = this.#quiet.notesOn ? this.#answers(web) : [];
    return { card: { caught: web.caught, answers }, tearing: null, news };
  }

  #answers(web: WebInfo): WebAnswer[] {
    const { mostMarks, mostSquads, fewest } = this.#rules;
    const marks = this.#port.query({ type: 'Marks' })?.marks.length ?? mostMarks;
    const squads = this.#port.query({ type: 'Squads' });
    const answers: WebAnswer[] = [];
    if (!web.avoided && marks < mostMarks) answers.push('avoid');
    if (!web.avoided && squads && squads.squads.length < mostSquads && squads.free >= fewest) {
      answers.push('tear');
    }
    return answers;
  }

  /** Whether a squad or a guard post is at it, or on its way. */
  #sent({ x, z }: WebInfo): boolean {
    const info = this.#port.query({ type: 'Squads' });
    const near = (at: { readonly x: number; readonly z: number }) =>
      Math.hypot(at.x - x, at.z - z) <= this.#rules.nearMm;
    return info !== null && (info.squads.some(near) || info.posts.some(near));
  }
}
