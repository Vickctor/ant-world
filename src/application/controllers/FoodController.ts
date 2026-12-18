import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';

/**
 * The piece of food whose card is open (M5-02e, ADR-0091): the player's view, not model state.
 * Only food the colony has seen is there to click.
 */
export class FoodController {
  readonly #port: SimulationPort;
  /** A click this near a piece of food means the food (mm). */
  readonly #reachMm: number;
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;

  constructor(port: SimulationPort, reachMm: number) {
    this.#port = port;
    this.#reachMm = reachMm;
  }

  /** The open piece's id, or null. */
  get opened(): number | null {
    return this.#opened;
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
    this.#set(id < 0 ? null : id);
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

  #set(id: number | null): void {
    if (id === this.#opened) return;
    this.#opened = id;
    for (const listener of this.#listeners) listener();
  }
}
