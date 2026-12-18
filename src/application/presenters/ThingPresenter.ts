import type { ThingController, ThingKind } from '../controllers/ThingController';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The open forest thing's card (M5-02e): what it is; kid mode tells it more simply. */
export interface ThingViewModel {
  readonly kind: ThingKind | null;
  readonly kid: boolean;
}

const NONE: ThingViewModel = { kind: null, kid: false };

/** The card of the forest thing the player clicked (M5-02e, ADR-0091). */
export class ThingPresenter extends Presenter<ThingViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: ThingController;
  readonly #stop: () => void;

  constructor(port: SimulationPort, controller: ThingController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(): ThingViewModel {
    const kind = this.#controller.opened;
    if (kind === null) return NONE;
    return { kind, kid: this.#port.query({ type: 'Game' }).difficulty === 'kid' };
  }
}
