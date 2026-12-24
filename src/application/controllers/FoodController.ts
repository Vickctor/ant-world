import type { SimulationPort } from '../SimulationPort';
import { CardController } from './CardController';

/**
 * The piece of food whose card is open (M5-02e, ADR-0091): the player's view, not model state.
 * Only food the colony has seen is there to click.
 */
export class FoodController extends CardController<number> {
  readonly #port: SimulationPort;
  /** A click this near a piece of food means the food (mm). */
  readonly #reachMm: number;

  constructor(port: SimulationPort, reachMm: number) {
    super();
    this.#port = port;
    this.#reachMm = reachMm;
  }

  /** The id of the seen piece of food nearest garden point (x, z) within reach, or −1. */
  at(x: number, z: number): number {
    let best = -1;
    let nearest = this.#reachMm;
    for (const item of this.#port.query({ type: 'Food' })?.items ?? []) {
      const away = Math.hypot(item.x - x, item.z - z);
      if (item.left <= 0 || away > nearest) continue;
      best = item.id;
      nearest = away;
    }
    return best;
  }

  /** Opens the card of the food at (x, z); closes it where there is none. */
  openAt(x: number, z: number): void {
    const id = this.at(x, z);
    this.setOpened(id < 0 ? null : id);
  }
}
