import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { SimulationPort } from '../SimulationPort';
import type { NoteQuiet } from './DecisionNotePresenter';
import { Presenter } from './Presenter';

export const STORM_ANSWERS = ['seal', 'rescue'] as const;
/** What the player can do about a coming cloudburst: close the entrance, carry the young down. */
export type StormAnswer = (typeof STORM_ANSWERS)[number];

/** A cloudburst on its way. */
export interface StormCard {
  /** Whole garden minutes until it breaks, rounded up. */
  readonly minutesLeft: number;
  /** What is still to be done; empty with the journal's questions switched off. */
  readonly answers: readonly StormAnswer[];
}

/** What a cloudburst cost, told for a while. */
export interface StormNews {
  readonly flooded: boolean;
  readonly ants: number;
  readonly brood: number;
  readonly sugarMg: number;
  readonly proteinMg: number;
}

export interface StormViewModel {
  readonly card: StormCard | null;
  readonly news: StormNews | null;
}

const NOTHING: StormViewModel = { card: null, news: null };

/**
 * The cloudburst on screen (M5-03a, ADR-0127): from its omen a card counts down and offers what
 * can be done; each answer sends its command at once. It goes when it is dismissed, when
 * everything is done, or when the rain comes. Afterwards the news tells what it cost.
 */
export class StormPresenter extends Presenter<StormViewModel> {
  readonly #port: SimulationPort;
  readonly #toldMs: number;
  readonly #quiet: NoteQuiet;
  readonly #stops: readonly Unsubscribe[];
  /** The storm whose card the player put away, by its first moment. */
  #dismissed: number | null = null;
  #brood = 0;
  #news: { readonly news: StormNews; readonly at: number } | null = null;

  /** `toldMs`: how long the news stays (real ms). */
  constructor(port: SimulationPort, toldMs: number, quiet: NoteQuiet) {
    super(NOTHING);
    this.#port = port;
    this.#toldMs = toldMs;
    this.#quiet = quiet;
    this.#stops = [
      port.on('CloudburstComing', () => {
        this.#brood = 0;
      }),
      port.on('BroodDrowned', ({ count }) => {
        this.#brood += count;
      }),
      port.on('CloudburstOver', ({ flooded, ants, sugarMg, proteinMg }) => {
        const brood = flooded ? this.#brood : 0;
        this.#news = {
          news: { flooded, ants, brood, sugarMg, proteinMg },
          at: port.query({ type: 'Time' }).wallMs,
        };
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  answer(answer: StormAnswer): void {
    if (answer === 'seal') this.#port.send({ type: 'SealEntrance', sealed: true });
    else this.#port.send({ type: 'RescueBrood', on: true });
    this.refresh();
  }

  /** The player lets it come. */
  dismiss(): void {
    this.#dismissed = this.#port.query({ type: 'Weather' })?.storm?.fromMs ?? null;
    this.refresh();
  }

  protected compute(): StormViewModel {
    const weather = this.#port.query({ type: 'Weather' });
    const { wallMs } = this.#port.query({ type: 'Time' });
    if (this.#news && wallMs - this.#news.at >= this.#toldMs) this.#news = null;
    const news = this.#news?.news ?? null;
    const storm = weather?.storm ?? null;
    const left = weather && storm ? storm.fromMs - weather.worldMs : 0;
    if (!storm || left <= 0) return { card: null, news };
    const entrance = this.#port.query({ type: 'Entrance' });
    const answers: StormAnswer[] = [];
    if (entrance?.phase === 'open' || entrance?.phase === 'opening') answers.push('seal');
    if (entrance && !entrance.rescue && entrance.rescueTo?.safe) answers.push('rescue');
    const away = this.#quiet.busy || this.#dismissed === storm.fromMs || answers.length === 0;
    const minutesLeft = Math.ceil(left / MS_PER_MINUTE);
    const asked = this.#quiet.notesOn ? answers : [];
    return { card: away ? null : { minutesLeft, answers: asked }, news };
  }
}
