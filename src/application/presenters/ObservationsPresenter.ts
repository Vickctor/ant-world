import type { Unsubscribe } from '@domain/core/EventBus';
import type { MadeObservation, ObservationId } from '@domain/progress/Observation';
import type { ObservationsInfo } from '../queries/observationAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One place of the journal's observations page. */
export interface ObservationPlace {
  readonly slot: number;
  /** The open observation; null while the place waits for its next deal. */
  readonly id: ObservationId | null;
  /** An empty place dealt anew only tomorrow (one was made here today). */
  readonly waits: boolean;
}

/** Why the last swap was refused: the day's swap is used up, or no other is possible now. */
export type SwapRefusal = 'used' | 'none';

export interface ObservationsViewModel {
  /** The open places; empty without a colony. */
  readonly places: readonly ObservationPlace[];
  /** Newest first, with whether the player has read it yet. */
  readonly made: readonly (MadeObservation & { readonly fresh: boolean })[];
  readonly total: number;
  /** Made observations not read yet (the book button's dot). */
  readonly unseen: number;
  /** The day's swap is used up. */
  readonly swapped: boolean;
  readonly refusal: SwapRefusal | null;
}

const NONE: ObservationsViewModel = {
  places: [],
  made: [],
  total: 0,
  unseen: 0,
  swapped: false,
  refusal: null,
};

/**
 * The field journal's observations page (M2-07b, ADR-0042): the open places with their tasks,
 * the made ones with their facts, and the day's swap. Reading the page tells the model, so the
 * book button's dot goes.
 */
export class ObservationsPresenter extends Presenter<ObservationsViewModel> {
  readonly #port: SimulationPort;
  readonly #total: number;
  readonly #stop: Unsubscribe;
  #info: ObservationsInfo | null = null;
  #refusal: SwapRefusal | null = null;

  constructor(port: SimulationPort, total: number) {
    super(NONE);
    this.#port = port;
    this.#total = total;
    this.#stop = port.on('CommandRejected', (event) => {
      if (event.command !== 'SwapObservation') return;
      this.#refusal = event.reason === 'too-many' ? 'used' : 'none';
      this.#info = null;
      this.refresh();
    });
  }

  /** The player reads the page: the new observations are not new any more. */
  see(): void {
    if (this.getSnapshot().unseen > 0) this.#port.send({ type: 'SeeObservations' });
  }

  /** The player asks for another observation in place `slot`. */
  swap(slot: number): void {
    this.#refusal = null;
    this.#info = null;
    this.#port.send({ type: 'SwapObservation', slot });
    this.refresh();
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: ObservationsViewModel): ObservationsViewModel {
    const info = this.#port.query({ type: 'Observations' });
    if (!info) return NONE;
    if (info === this.#info) return previous;
    this.#info = info;
    const freshFrom = info.made.length - info.unseen;
    return {
      places: info.places.map((place, slot) => ({ slot, id: place.id, waits: place.waits })),
      made: info.made.map((made, k) => ({ ...made, fresh: k >= freshFrom })).reverse(),
      total: this.#total,
      unseen: info.unseen,
      swapped: info.swapped,
      refusal: this.#refusal,
    };
  }
}
