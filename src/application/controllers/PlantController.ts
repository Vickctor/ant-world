import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';

/** A garden plant where a click finds it: its centre and its rosette's radius (mm). */
export interface PlantSpot {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** The garden plant whose card is open (M4-02b): the player's view, not model state. */
export class PlantController {
  readonly #plants: readonly PlantSpot[];
  readonly #port: Pick<SimulationPort, 'send'>;
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;

  /** `plants`: the garden's plants, by their index in the blueprint. */
  constructor(plants: readonly PlantSpot[], port: Pick<SimulationPort, 'send'>) {
    this.#plants = plants;
    this.#port = port;
  }

  /** Lets the open plant's aphids be eaten when protein is short, or only milked (M10-05). */
  setEating(on: boolean): void {
    const plant = this.#opened;
    if (plant !== null) this.#port.send({ type: 'SetAphidEating', plant, on });
  }

  /** The open plant's index, or null. */
  get opened(): number | null {
    return this.#opened;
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
    this.#set(plant < 0 ? null : plant);
  }

  /** Opens plant `plant`'s card (its index), as when its stalk was clicked. */
  open(plant: number): void {
    this.#set(plant >= 0 && plant < this.#plants.length ? plant : null);
  }

  close(): void {
    this.#set(null);
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(plant: number | null): void {
    if (plant === this.#opened) return;
    this.#opened = plant;
    for (const listener of this.#listeners) listener();
  }
}
