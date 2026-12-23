import { WILD_UPGRADES, type WildId } from '@domain/wilds/Wilds';
import type { SimulationPort } from '../SimulationPort';
import type { WildInfo } from '../wildsInfo';
import { Presenter } from './Presenter';

/**
 * Where a special area stands: not known; its passage found; a trail leads there, so it can be
 * opened; being opened; open.
 */
export type WildStage = 'unknown' | 'found' | 'ready' | 'building' | 'open';

export interface WildRow {
  readonly id: WildId;
  readonly stage: WildStage;
  /** How far its opening is (percent). */
  readonly percent: number;
  readonly lostToday: number;
  /** Open, and its peril is about now. */
  readonly danger: boolean;
}

/** What happened there lately. */
export interface WildNews {
  readonly place: WildId;
  readonly what: 'found' | 'opened' | 'lost' | 'scared';
}

export interface WildsViewModel {
  readonly places: readonly WildRow[];
  readonly news: WildNews | null;
}

const NOTHING: WildsViewModel = { places: [], news: null };

/** The forest's special areas on screen (M7-07, ADR-0131): where each stands, and their news. */
export class WildsPresenter extends Presenter<WildsViewModel> {
  readonly #port: SimulationPort;
  readonly #toldMs: number;
  readonly #stops: readonly (() => void)[];
  #news: { readonly news: WildNews; readonly at: number } | null = null;

  /** News stays for `toldMs` (real ms). */
  constructor(port: SimulationPort, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#toldMs = toldMs;
    this.#stops = [
      port.on('WildFound', ({ place }) => this.#tell(place, 'found')),
      port.on('WildOpened', ({ place }) => this.#tell(place, 'opened')),
      port.on('WildStruck', ({ place, killed }) => this.#tell(place, killed ? 'lost' : 'scared')),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  #tell(place: WildId, what: WildNews['what']): void {
    this.#news = { news: { place, what }, at: this.#port.query({ type: 'Time' }).wallMs };
  }

  protected compute(): WildsViewModel {
    const { wallMs } = this.#port.query({ type: 'Time' });
    if (this.#news && wallMs - this.#news.at >= this.#toldMs) this.#news = null;
    const places = this.#port.query({ type: 'Wilds' });
    return { places: places.map((place) => this.#row(place)), news: this.#news?.news ?? null };
  }

  #row({ id, found, trail, open, lostToday, danger }: WildInfo): WildRow {
    const upgrades = this.#port.query({ type: 'Upgrades' });
    const opening = upgrades?.building === WILD_UPGRADES[id];
    const progress = upgrades?.items.find((item) => item.id === WILD_UPGRADES[id])?.progress ?? 0;
    let stage: WildStage = 'unknown';
    if (open) stage = 'open';
    else if (opening) stage = 'building';
    else if (found) stage = trail ? 'ready' : 'found';
    return { id, stage, percent: Math.floor(progress * 100), lostToday, danger: open && danger };
  }
}
