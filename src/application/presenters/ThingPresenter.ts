import type { ThingController, ThingKind } from '../controllers/ThingController';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import type { Words } from './Words';

/** The open forest thing's card (M5-02e): what it is; kid mode tells it more simply. */
export interface ThingViewModel {
  readonly kind: ThingKind | null;
  readonly simple: boolean;
}

const NONE: ThingViewModel = { kind: null, simple: false };

/** The card of the forest thing the player clicked (M5-02e, ADR-0091). */
export class ThingPresenter extends Presenter<ThingViewModel> {
  readonly #port: SimulationPort;
  readonly #words: Words;
  readonly #controller: ThingController;

  constructor(port: SimulationPort, controller: ThingController, words: Words) {
    super(NONE);
    this.#port = port;
    this.#words = words;
    this.#controller = controller;
    this.listen(controller.onChange(() => this.refresh()));
  }

  protected compute(): ThingViewModel {
    const kind = this.#controller.opened;
    if (kind === null) return NONE;
    return { kind, simple: this.#words.simpleWords };
  }
}
