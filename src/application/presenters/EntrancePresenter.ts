import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { SealPhase } from '@domain/entrance/EntranceSeal';
import type { RescueTarget } from '../entranceInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** What became of the entrance or the young; told for a while. */
export interface EntranceNews {
  readonly kind:
    | 'sealed'
    | 'opened'
    | 'drowned'
    | 'closingRain'
    | 'closingSpider'
    | 'rescued'
    | 'rescueOver';
  readonly count: number;
}

/** The young being carried down (MS-07b). */
export interface RescueViewModel {
  /** Young not yet down. */
  readonly left: number;
  /** Minutes of the garden's time until they go back by themselves; null while it rains. */
  readonly minutesLeft: number | null;
  readonly byColony: boolean;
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
  /** A cloudburst does (M5-03a). */
  readonly burst: boolean;
  readonly news: EntranceNews | null;
  /** The rescue under way, or null (MS-07b). */
  readonly rescue: RescueViewModel | null;
  /** Where the young go, or would go; null without chambers. */
  readonly rescueTo: RescueTarget | null;
  /** The self-closing upgrade: not built, on or off. */
  readonly auto: 'locked' | 'on' | 'off';
  /** The colony closed the entrance by itself. */
  readonly byColony: boolean;
}

const NOTHING: EntranceViewModel = {
  available: false,
  phase: 'open',
  minutesLeft: null,
  filled: 0,
  flooding: false,
  burst: false,
  news: null,
  rescue: null,
  rescueTo: null,
  auto: 'locked',
  byColony: false,
};

/**
 * The nest entrance sealed against rain and the spider, or opened (MS-07, ADR-0073); the young
 * rescued and the self-closing entrance (MS-07b, ADR-0075).
 */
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
      port.on('EntranceClosingByItself', ({ reason }) =>
        this.#tell(reason === 'rain' ? 'closingRain' : 'closingSpider', 0),
      ),
      port.on('BroodRescueBegan', () => this.#tell('rescued', 0)),
      port.on('BroodRescueEnded', () => this.#tell('rescueOver', 0)),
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

  /** Has the young carried down, or back where they belong (MS-07b). */
  toggleRescue(): void {
    const info = this.#port.query({ type: 'Entrance' });
    if (!info) return;
    this.#port.send({ type: 'RescueBrood', on: info.rescue === null });
  }

  /** Switches the self-closing entrance on or off, once built (MS-07b). */
  toggleAuto(): void {
    const auto = this.#port.query({ type: 'Entrance' })?.auto;
    if (auto === 'on' || auto === 'off')
      this.#port.send({ type: 'SetAutoSeal', on: auto === 'off' });
  }

  protected compute(): EntranceViewModel {
    const info = this.#port.query({ type: 'Entrance' });
    if (!info) return NOTHING;
    if (this.#news && this.#now() - this.#news.at >= this.#toldMs) this.#news = null;
    const { phase, endsAtMs, worldMs, filled, flooding, rescue } = info;
    return {
      available: true,
      phase,
      minutesLeft: minutesTo(endsAtMs, worldMs),
      filled: Math.round(filled * 100),
      flooding,
      burst: info.burst,
      news: this.#news?.news ?? null,
      rescue: rescue && {
        left: rescue.left,
        minutesLeft: minutesTo(rescue.endsAtMs, worldMs),
        byColony: rescue.byColony,
      },
      rescueTo: info.rescueTo,
      auto: info.auto,
      byColony: info.byColony,
    };
  }

  #tell(kind: EntranceNews['kind'], count: number): void {
    this.#news = { news: { kind, count }, at: this.#now() };
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).wallMs;
  }
}

/** Whole minutes from `nowMs` until `atMs`, rounded up; null when not known. */
function minutesTo(atMs: number | null, nowMs: number): number | null {
  return atMs === null ? null : Math.ceil(Math.max(0, atMs - nowMs) / MS_PER_MINUTE);
}
