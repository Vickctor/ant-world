import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The summary of the latest long absence (M2-06), and whether its page is open. */
export interface AwaySummaryViewModel {
  /** The latest absence's summary, while the game keeps one; null before the first. */
  readonly record: AbsenceRecord | null;
  readonly open: boolean;
}

/** Where the summary's page tells the ants the player knew, once it is closed. */
export interface FamiliarNews {
  recall(antIds: readonly number[]): void;
}

const NONE: AwaySummaryViewModel = { record: null, open: false };

/**
 * „Amíg távol voltál” (M2-06, ADR-0038): the page opens by itself when a long absence left a
 * summary the player has not closed yet, once the catch-up is done (at the start, or when a
 * tab hidden long is looked at again). The latest one can be opened again from the settings,
 * until the next absence brings a new one. Closing it the first time tells the model, and
 * then the quiet lines about the ants the player knew who died while away come.
 */
export class AwaySummaryPresenter extends Presenter<AwaySummaryViewModel> {
  readonly #port: SimulationPort;
  readonly #catchUp: { readonly busy: boolean };
  readonly #news: FamiliarNews;
  /** The summary the player closed, until the model knows (the command waits for a tick). */
  #closed: AbsenceRecord | null = null;
  #reopened = false;

  constructor(port: SimulationPort, catchUp: { readonly busy: boolean }, news: FamiliarNews) {
    super(NONE);
    this.#port = port;
    this.#catchUp = catchUp;
    this.#news = news;
  }

  /** Opens the latest summary again (from the settings). */
  reopen(): void {
    this.#reopened = true;
    this.refresh();
  }

  close(): void {
    const record = this.getSnapshot().record;
    this.#reopened = false;
    if (record && !record.seen && record !== this.#closed) {
      this.#closed = record;
      this.#port.send({ type: 'SeeAbsence' });
      this.#news.recall(record.familiar);
    }
    this.refresh();
  }

  protected compute(previous: AwaySummaryViewModel): AwaySummaryViewModel {
    const record = this.#port.query({ type: 'Absence' });
    if (!record) return NONE;
    const fresh = !record.seen && record !== this.#closed;
    const open = !this.#catchUp.busy && (this.#reopened || fresh);
    if (record === previous.record && open === previous.open) return previous;
    return { record, open };
  }
}
