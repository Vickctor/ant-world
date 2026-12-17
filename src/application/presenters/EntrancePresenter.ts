import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { SealPhase } from '@domain/entrance/EntranceSeal';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** What became of the entrance, or of the young in a soaked chamber; told for a while. */
export interface EntranceNews {
  readonly kind: 'sealed' | 'opened' | 'drowned';
  readonly count: number;
}

export interface EntranceViewModel {
  /** False without a colony: the button stays away. */
  readonly available: boolean;
  readonly phase: SealPhase;
  /** Minutes of the garden's time the phase lasts yet, rounded up; null when not known. */
  readonly minutesLeft: number | null;
  /** How far the hole is filled, whole percent. */
  readonly filled: number;
  /** Rain runs in at the open entrance now. */
  readonly flooding: boolean;
  readonly news: EntranceNews | null;
}

const NOTHING: EntranceViewModel = {
  available: false,
  phase: 'open',
  minutesLeft: null,
  filled: 0,
  flooding: false,
  news: null,
};

/** The nest entrance sealed against rain and the spider, or opened (MS-07, ADR-0073). */
export class EntrancePresenter extends Presenter<EntranceViewModel> {
  readonly #port: SimulationPort;
  readonly #toldMs: number;
  readonly #stops: readonly Unsubscribe[];
  #news: { readonly news: EntranceNews; readonly at: number } | null = null;

  /** `toldMs`: how long a piece of news stays (real ms). */
  constructor(port: SimulationPort, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#toldMs = toldMs;
    this.#stops = [
      port.on('EntranceSealed', () => this.#tell('sealed', 0)),
      port.on('EntranceOpened', () => this.#tell('opened', 0)),
      port.on('BroodDrowned', ({ count }) => {
        const before = this.#news?.news.kind === 'drowned' ? this.#news.news.count : 0;
        this.#tell('drowned', before + count);
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  /** Closes the entrance, or has it opened (a closing not yet done is called off). */
  toggle(): void {
    const phase = this.#port.query({ type: 'Entrance' })?.phase;
    if (!phase) return;
    this.#port.send({ type: 'SealEntrance', sealed: phase === 'open' || phase === 'opening' });
  }

  protected compute(): EntranceViewModel {
    const info = this.#port.query({ type: 'Entrance' });
    if (!info) return NOTHING;
    if (this.#news && this.#now() - this.#news.at >= this.#toldMs) this.#news = null;
    const { phase, endsAtMs, worldMs, filled, flooding } = info;
    const left = endsAtMs === null ? null : Math.max(0, endsAtMs - worldMs);
    return {
      available: true,
      phase,
      minutesLeft: left === null ? null : Math.ceil(left / MS_PER_MINUTE),
      filled: Math.round(filled * 100),
      flooding,
      news: this.#news?.news ?? null,
    };
  }

  #tell(kind: EntranceNews['kind'], count: number): void {
    this.#news = { news: { kind, count }, at: this.#now() };
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).wallMs;
  }
}
