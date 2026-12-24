import type { SimulationPort } from '../SimulationPort';
import { CardController } from './CardController';

/** A garden plant where a click finds it: its centre and its rosette's radius (mm). */
export interface PlantSpot {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** The garden plant whose card is open (M4-02b): the player's view, not model state. */
export class PlantController extends CardController<number> {
  readonly #plants: readonly PlantSpot[];
  readonly #port: Pick<SimulationPort, 'send'>;

  /** `plants`: the garden's plants, by their index in the blueprint. */
  constructor(plants: readonly PlantSpot[], port: Pick<SimulationPort, 'send'>) {
    super();
    this.#plants = plants;
    this.#port = port;
  }

  /** Lets the open plant's aphids be eaten when protein is short, or only milked (M10-05). */
  setEating(on: boolean): void {
    const plant = this.opened;
    if (plant !== null) this.#port.send({ type: 'SetAphidEating', plant, on });
  }

  /** The plant whose rosette covers garden point (x, z) (mm), or −1. */
  at(x: number, z: number): number {
    for (let plant = 0; plant < this.#plants.length; plant++) {
      const spot = this.#plants[plant];
      if (spot && (x - spot.x) ** 2 + (z - spot.z) ** 2 <= spot.radiusMm ** 2) return plant;
    }
    return -1;
  }

  /** Opens the card of the plant at (x, z); closes it where there is none. */
  openAt(x: number, z: number): void {
    const plant = this.at(x, z);
    this.setOpened(plant < 0 ? null : plant);
  }

  /** Opens plant `plant`'s card (its index), as when its stalk was clicked. */
  open(plant: number): void {
    this.setOpened(plant >= 0 && plant < this.#plants.length ? plant : null);
  }
}
