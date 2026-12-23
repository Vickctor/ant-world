import { BARN_PLANT } from '@domain/world/aphidBarn';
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
  /** Their eggs in the nest (M10-01). */
  readonly stored: number;
  /** Fresh honeydew waiting for the milkers (mg, tenths). */
  readonly honeydewMg: number;
  /** Kid mode tells of the plant more simply (M5-02e). */
  readonly kid: boolean;
  /** The tenders may take aphids of the surplus home as protein (M5-02h). */
  readonly eatAphids: boolean;
  /** How much of the aphid barn round its stalk stands (whole %, M3-02b); null without one. */
  readonly barn: number | null;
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
    const aphids = this.#port.query({ type: 'Aphids' });
    const colony = aphids?.colonies.find((c) => c.plant === plant);
    const barn = plant === BARN_PLANT && aphids?.barn ? Math.round(aphids.barn.share * 100) : null;
    const known = colony?.known ?? true;
    // What no scout has seen shows as nothing.
    const seen = known ? colony : undefined;
    const card: PlantCardModel = {
      plant,
      aphids: known ? (colony?.count ?? 0) : null,
      eggs: seen?.eggs ?? 0,
      stored: seen?.stored ?? 0,
      honeydewMg: Math.round((seen?.honeydewMg ?? 0) * 10) / 10,
      kid: this.#port.query({ type: 'Game' }).difficulty === 'kid',
      eatAphids: this.#port.query({ type: 'Directives' })?.eatAphids ?? false,
      barn: barn !== null && barn > 0 ? barn : null,
    };
    if (previous.card && same(previous.card, card)) return previous;
    return { card };
  }
}

/** Whether two cards show the same: every value of the card is a plain one. */
function same(a: PlantCardModel, b: PlantCardModel): boolean {
  return (Object.keys(b) as (keyof PlantCardModel)[]).every((key) => a[key] === b[key]);
}
