import { CUE_OF, HEARD_EVENTS, type HeardEvent } from '../audio/cues';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { Told } from './Told';

export interface CaptionViewModel {
  /** What was heard just now; null when nothing was, or the player wants no captions. */
  readonly heard: HeardEvent | null;
  readonly danger: boolean;
}

const SILENT: CaptionViewModel = { heard: null, danger: false };

/**
 * A line for each of the danger and success sounds (M11-03, ADR-0186), for those who do not hear
 * them or play without sound. A danger is not put out by a success that comes beside it.
 */
export class CaptionPresenter extends Presenter<CaptionViewModel> {
  readonly #settings: { readonly captions: boolean };
  readonly #told: Told<HeardEvent>;

  constructor(port: SimulationPort, showMs: number, settings: { readonly captions: boolean }) {
    super(SILENT);
    this.#settings = settings;
    this.#told = new Told(port, showMs);
    for (const type of HEARD_EVENTS) this.listen(port.on(type, () => this.#hear(type)));
  }

  protected compute(): CaptionViewModel {
    const heard = this.#settings.captions ? this.#told.current : null;
    return heard ? { heard, danger: CUE_OF[heard] === 'danger' } : SILENT;
  }

  #hear(type: HeardEvent): void {
    const now = this.#told.current;
    if (now && CUE_OF[now] === 'danger' && CUE_OF[type] !== 'danger') return;
    this.#told.tell(type);
  }
}
