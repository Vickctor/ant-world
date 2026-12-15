import type { StampId } from '@domain/progress/Stamp';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The quiet card of new stamps. */
export interface StampNotice {
  /** Its own key: a new card stamps anew. */
  readonly key: number;
  /** The new stamps, in the order they were earned. */
  readonly stamps: readonly StampId[];
}

export interface StampNoticeViewModel {
  readonly notice: StampNotice | null;
  /** How long a card stays (real ms), for its fading. */
  readonly showMs: number;
}

/** What holds the card back: a catch-up running, or the absence's summary open. */
export interface NoticeQuiet {
  readonly busy: boolean;
}

/**
 * A quiet card for new stamps (M2-07, ADR-0041), where the quiet news show: one stamp with its
 * name, or how many came. It comes as soon as the colony earns one in live play; the ones a
 * catch-up brought wait until the absence's summary has been closed and come on one card. It
 * fades after `showMs` of real time, goes when the player looks at the journal, or is put away.
 * The stamps the game had when it was loaded are no news: the book button's dot tells of them.
 */
export class StampNoticePresenter extends Presenter<StampNoticeViewModel> {
  readonly #port: SimulationPort;
  readonly #quiet: NoticeQuiet;
  /** How many stamps the game had told of. */
  #told: number;
  #open: { readonly notice: StampNotice; readonly at: number } | null = null;
  #nextKey = 1;

  constructor(port: SimulationPort, showMs: number, quiet: NoticeQuiet) {
    super({ notice: null, showMs });
    this.#port = port;
    this.#quiet = quiet;
    this.#told = port.query({ type: 'Stamps' })?.earned.length ?? 0;
  }

  /** Puts the card away. */
  dismiss(): void {
    this.#open = null;
    this.refresh();
  }

  protected compute(previous: StampNoticeViewModel): StampNoticeViewModel {
    const info = this.#port.query({ type: 'Stamps' });
    const now = this.#port.query({ type: 'Time' }).wallMs;
    if (!info) {
      this.#open = null;
    } else if (!this.#quiet.busy && info.earned.length > this.#told) {
      const fresh = info.earned.slice(this.#told).map((stamp) => stamp.id);
      this.#told = info.earned.length;
      const stamps = this.#open ? [...this.#open.notice.stamps, ...fresh] : fresh;
      this.#open = { notice: { key: this.#nextKey++, stamps }, at: now };
    } else if (this.#open && (info.unseen === 0 || now - this.#open.at >= previous.showMs)) {
      this.#open = null;
    }
    const notice = this.#open?.notice ?? null;
    return notice === previous.notice ? previous : { notice, showMs: previous.showMs };
  }
}
