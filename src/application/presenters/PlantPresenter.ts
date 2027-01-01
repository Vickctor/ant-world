import { BARN_PLANT } from '@domain/world/aphidBarn';
import type { PlantController } from '../controllers/PlantController';
import type { AphidColonyInfo, SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import type { Words } from './Words';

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
  readonly simple: boolean;
  /** The most honeydew its aphids can give in a day, milked (whole mg, M10-05). */
  readonly yieldMg: number;
  /** The tenders may take aphids of the surplus home as protein (M5-02h; per colony, M10-05). */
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
  readonly #words: Words;
  readonly #controller: PlantController;
  readonly #dayMg: readonly number[];

  /** `dayMg`: what one aphid of each plant's species gives in a day, tended. */
  constructor(
    port: SimulationPort,
    controller: PlantController,
    words: Words,
    dayMg: readonly number[] = [],
  ) {
    super(NONE);
    this.#dayMg = dayMg;
    this.#port = port;
    this.#words = words;
    this.#controller = controller;
    this.listen(controller.onChange(() => this.refresh()));
  }

  protected compute(): PlantViewModel {
    const plant = this.#controller.opened;
    return plant === null ? NONE : { card: this.#card(plant) };
  }

  #card(plant: number): PlantCardModel {
    const aphids = this.#port.query({ type: 'Aphids' });
    const colony = aphids?.colonies.find((c) => c.plant === plant);
    const barn = plant === BARN_PLANT && aphids?.barn ? Math.round(aphids.barn.share * 100) : null;
    const known = colony?.known ?? true;
    // What no scout has seen shows as nothing.
    const seen = known ? colony : undefined;
    return {
      plant,
      aphids: known ? (colony?.count ?? 0) : null,
      eggs: seen?.eggs ?? 0,
      stored: seen?.stored ?? 0,
      honeydewMg: Math.round((seen?.honeydewMg ?? 0) * 10) / 10,
      simple: this.#words.simpleWords,
      yieldMg: this.#yieldMg(plant, seen),
      eatAphids: seen?.eaten ?? false,
      barn: barn !== null && barn > 0 ? barn : null,
    };
  }

  #yieldMg(plant: number, herd: AphidColonyInfo | undefined): number {
    if (!herd) return 0;
    return Math.round(herd.count * herd.yieldFactor * (this.#dayMg[plant] ?? 0));
  }
}
