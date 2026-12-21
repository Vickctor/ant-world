import type { PlantController } from '../controllers/PlantController';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The open plant's card (M4-02b), in the whole numbers it shows. */
export interface PlantCardModel {
  readonly plant: number;
  /**
   * The aphids on it as far as the colony knows: null while no scout has found them (MS-04);
   * 0 where there are none, or only their eggs.
   */
  readonly aphids: number | null;
  /** Their winter eggs, as far as the colony knows. */
  readonly eggs: number;
  /** Fresh honeydew waiting for the milkers (mg, tenths). */
  readonly honeydewMg: number;
  /** Kid mode tells of the plant more simply (M5-02e). */
  readonly kid: boolean;
  /** The tenders may take aphids of the surplus home as protein (M5-02h). */
  readonly eatAphids: boolean;
}

export interface PlantViewModel {
  readonly card: PlantCardModel | null;
}

const NONE: PlantViewModel = { card: null };

/**
 * The card of the garden plant the player clicked (M4-02b, ADR-0081): its aphids, the honeydew
 * waiting, and in winter the eggs. What no scout has seen stays hidden, as in the garden.
 */
export class PlantPresenter extends Presenter<PlantViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: PlantController;
  readonly #stop: () => void;

  constructor(port: SimulationPort, controller: PlantController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: PlantViewModel): PlantViewModel {
    const plant = this.#controller.opened;
    if (plant === null) return NONE;
    const colony = this.#port.query({ type: 'Aphids' })?.colonies.find((c) => c.plant === plant);
    const known = colony?.known ?? true;
    const card: PlantCardModel = {
      plant,
      aphids: known ? (colony?.count ?? 0) : null,
      eggs: known ? (colony?.eggs ?? 0) : 0,
      honeydewMg: known ? Math.round((colony?.honeydewMg ?? 0) * 10) / 10 : 0,
      kid: this.#port.query({ type: 'Game' }).difficulty === 'kid',
      eatAphids: this.#port.query({ type: 'Directives' })?.eatAphids ?? false,
    };
    const old = previous.card;
    if (
      old &&
      old.plant === card.plant &&
      old.aphids === card.aphids &&
      old.eggs === card.eggs &&
      old.honeydewMg === card.honeydewMg &&
      old.kid === card.kid &&
      old.eatAphids === card.eatAphids
    ) {
      return previous;
    }
    return { card };
  }
}
