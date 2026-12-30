import { MS_PER_MINUTE } from '@domain/core/units';
import type { BirdDanger } from '../alarmInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** What the last spider's or hungry bird's visit came to, or that the alarm ran out; told for a while. */
export interface AlarmNews {
  readonly kind: 'over' | 'none' | 'caught' | 'scared' | 'driven' | 'birdNone' | 'birdCaught';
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
  /** The hungry bird about whose warning the player has not closed (MV-02), or null. */
  readonly bird: BirdDanger | null;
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
  bird: null,
  news: null,
};

/** The spider's news and the alarm that calls everyone home (MS-11, ADR-0067). */
export class AlarmPresenter extends Presenter<AlarmViewModel> {
  readonly #port: SimulationPort;
  readonly #news: Told<AlarmNews>;

  /** The spider whose warning the player has read. */
  #readId: number | null = null;
  /** …and the bird. */
  #readBird: number | null = null;

  /** `toldMs`: how long a piece of news stays (real ms). */
  constructor(port: SimulationPort, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#news = new Told(port, toldMs);
    this.listen(
      port.on('AlarmOver', () => this.#news.tell({ kind: 'over', count: 0 })),
      port.on('SpiderCame', () => {
        this.#news.clear();
      }),
      port.on('BirdComing', () => {
        this.#news.clear();
      }),
      port.on('BirdLeft', ({ caught }) => {
        this.#news.tell({ kind: caught === 0 ? 'birdNone' : 'birdCaught', count: caught });
      }),
      port.on('SpiderLeft', ({ caught, killed, driven }) => {
        const reached = caught === 0 ? 'none' : killed ? 'caught' : 'scared';
        this.#news.tell({ kind: driven ? 'driven' : reached, count: caught });
      }),
    );
  }

  /** Calls everyone home, or calls the alarm off. */
  toggle(): void {
    const on = this.#port.query({ type: 'Alarm' })?.leftMs == null;
    this.#news.clear();
    this.#port.send({ type: 'SetAlarm', on });
  }

  /** The player has read the spider's warning: it stays away until the next one comes. */
  dismissWarning(): void {
    this.#readId = this.getSnapshot().spiderId;
    this.refresh();
  }

  /** The same for the hungry bird's. */
  dismissBird(): void {
    this.#readBird = this.getSnapshot().bird?.id ?? null;
    this.refresh();
  }

  protected compute(): AlarmViewModel {
    const info = this.#port.query({ type: 'Alarm' });
    if (!info) return NOTHING;
    const { spider, bird } = info;
    return {
      available: true,
      minutesLeft: info.leftMs === null ? null : Math.ceil(info.leftMs / MS_PER_MINUTE),
      spiderId: spider?.id ?? null,
      warning: spider !== null && !spider.fleeing && spider.id !== this.#readId,
      caught: spider?.caught ?? 0,
      fleeing: spider?.fleeing ?? false,
      kills: this.#port.query({ type: 'Game' }).difficulty !== 'kid',
      bird: bird?.id === this.#readBird ? null : bird,
      news: this.#news.current,
    };
  }
}
