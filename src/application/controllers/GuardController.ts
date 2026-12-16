import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';

/**
 * Marking the guard posts (MS-10, ADR-0071): armed, the next click on the garden puts a post
 * there. How many ants guard them is set with the rest of the work (`ColonyController.assign`).
 */
export class GuardController {
  readonly #port: SimulationPort;
  /** The circle its guards keep to (mm), for the preview under the pointer. */
  readonly radiusMm: number;
  readonly #listeners = new Set<() => void>();
  #armed = false;

  constructor(port: SimulationPort, radiusMm: number) {
    this.#port = port;
    this.radiusMm = radiusMm;
  }

  /** The next click on the garden marks a post. */
  get armed(): boolean {
    return this.#armed;
  }

  arm(): void {
    this.#set(true);
  }

  putAway(): void {
    this.#set(false);
  }

  /** A click at (x, z) with the tool armed. */
  place(x: number, z: number): void {
    if (!this.#armed) return;
    this.#set(false);
    this.#port.send({ type: 'PlacePost', x, z });
  }

  remove(slot: number): void {
    this.#port.send({ type: 'RemovePost', slot });
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(armed: boolean): void {
    if (this.#armed === armed) return;
    this.#armed = armed;
    for (const listener of this.#listeners) listener();
  }
}
