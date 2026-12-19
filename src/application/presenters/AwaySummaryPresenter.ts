import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { type StoreNutrient, shareOf, storeFulls } from './storeShare';

/** The summary of the latest long absence (M2-06), and whether it waits to be read. */
export interface AwaySummaryViewModel {
  /** The latest absence's summary, while the game keeps one; null before the first. */
  readonly record: AbsenceRecord | null;
  /** It is new and unread, and nothing is caught up: the field journal opens at its page. */
  readonly open: boolean;
  /**
   * What the food brought in fills of each HUD store meter, % to a tenth (M5-02g), told against
   * the meters when the summary was first shown.
   */
  readonly shares: Readonly<Record<StoreNutrient, number>>;
}

/** Where the summary's page tells the ants the player knew, once it is closed. */
const NO_SHARES = { protein: 0, sugar: 0, water: 0 } as const;

function sharesOf(record: AbsenceRecord, port: SimulationPort): Record<StoreNutrient, number> {
  const fulls = storeFulls(port);
  return {
    protein: shareOf(record.proteinMg, fulls.protein),
    sugar: shareOf(record.sugarMg, fulls.sugar),
    water: shareOf(record.waterMg, fulls.water),
  };
}

export interface FamiliarNews {
  recall(antIds: readonly number[]): void;
}

const NONE: AwaySummaryViewModel = { record: null, open: false, shares: NO_SHARES };

/**
 * „Amíg távol voltál” (M2-06, ADR-0038): the page opens by itself when a long absence left a
 * summary the player has not closed yet, once the catch-up is done (at the start, or when a
 * tab hidden long is looked at again). The latest one stays on its page of the field journal
 * (M2-07, ADR-0041) until the next absence brings a new one. Closing it the first time tells
 * the model, and then the quiet lines about the ants the player knew who died while away come.
 */
export class AwaySummaryPresenter extends Presenter<AwaySummaryViewModel> {
  readonly #port: SimulationPort;
  readonly #catchUp: { readonly busy: boolean };
  readonly #news: FamiliarNews;
  /** The summary the player closed, until the model knows (the command waits for a tick). */
  #closed: AbsenceRecord | null = null;

  constructor(port: SimulationPort, catchUp: { readonly busy: boolean }, news: FamiliarNews) {
    super(NONE);
    this.#port = port;
    this.#catchUp = catchUp;
    this.#news = news;
  }

  /** The player read it: its page in the journal was closed or left. */
  close(): void {
    const record = this.getSnapshot().record;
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
    const open = !this.#catchUp.busy && fresh;
    if (record === previous.record && open === previous.open) return previous;
    const shares = record === previous.record ? previous.shares : sharesOf(record, this.#port);
    return { record, open, shares };
  }
}
