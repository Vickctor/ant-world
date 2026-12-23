import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** What the last spider's visit came to, or that the alarm ran out; told for a while. */
export interface AlarmNews {
  readonly kind: 'over' | 'none' | 'caught' | 'scared' | 'driven';
  readonly count: number;
}

export interface AlarmViewModel {
  /** False without a colony: the panel stays away. */
  readonly available: boolean;
  /** Minutes of the garden's time the alarm lasts yet, rounded up; null: there is none. */
  readonly minutesLeft: number | null;
  /** The spider in the garden now, or null, and the ants it has reached. */
  readonly spiderId: number | null;
  /** Whether its warning is up: until the player has read it, or the spider flees. */
  readonly warning: boolean;
  readonly caught: number;
  /** Driven off: it is on its way out, a danger no more. */
  readonly fleeing: boolean;
  /** Whether its catches die (they are only frightened where nobody dies). */
  readonly kills: boolean;
  readonly news: AlarmNews | null;
}

const NOTHING: AlarmViewModel = {
  available: false,
  minutesLeft: null,
  spiderId: null,
  warning: false,
  caught: 0,
  fleeing: false,
  kills: true,
  news: null,
};

/** The spider's news and the alarm that calls everyone home (MS-11, ADR-0067). */
export class AlarmPresenter extends Presenter<AlarmViewModel> {
  readonly #port: SimulationPort;
  readonly #toldMs: number;
  readonly #stops: readonly Unsubscribe[];
  #news: { readonly news: AlarmNews; readonly at: number } | null = null;

  /** The spider whose warning the player has read. */
  #readId: number | null = null;

  /** `toldMs`: how long a piece of news stays (real ms). */
  constructor(port: SimulationPort, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#toldMs = toldMs;
    this.#stops = [
      port.on('AlarmOver', () => this.#tell({ kind: 'over', count: 0 })),
      port.on('SpiderCame', () => {
        this.#news = null;
      }),
      port.on('SpiderLeft', ({ caught, killed, driven }) => {
        const reached = caught === 0 ? 'none' : killed ? 'caught' : 'scared';
        this.#tell({ kind: driven ? 'driven' : reached, count: caught });
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  /** Calls everyone home, or calls the alarm off. */
  toggle(): void {
    const on = this.#port.query({ type: 'Alarm' })?.leftMs == null;
    this.#news = null;
    this.#port.send({ type: 'SetAlarm', on });
  }

  /** The player has read the spider's warning: it stays away until the next one comes. */
  dismissWarning(): void {
    this.#readId = this.getSnapshot().spiderId;
    this.refresh();
  }

  protected compute(): AlarmViewModel {
    const info = this.#port.query({ type: 'Alarm' });
    if (!info) return NOTHING;
    if (this.#news && this.#now() - this.#news.at >= this.#toldMs) this.#news = null;
    const { spider } = info;
    return {
      available: true,
      minutesLeft: info.leftMs === null ? null : Math.ceil(info.leftMs / MS_PER_MINUTE),
      spiderId: spider?.id ?? null,
      warning: spider !== null && !spider.fleeing && spider.id !== this.#readId,
      caught: spider?.caught ?? 0,
      fleeing: spider?.fleeing ?? false,
      kills: this.#port.query({ type: 'Game' }).difficulty !== 'kid',
      news: this.#news?.news ?? null,
    };
  }

  #tell(news: AlarmNews): void {
    this.#news = { news, at: this.#now() };
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).wallMs;
  }
}
