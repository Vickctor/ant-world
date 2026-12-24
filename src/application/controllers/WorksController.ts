import type { SimulationPort } from '../SimulationPort';
import { Controller } from './Controller';

/**
 * The earthworks in the garden (M8-03, ADR-0147): the rampart at a click, a depot where the next
 * click on the garden falls while the tool is armed.
 */
export class WorksController extends Controller {
  readonly #port: SimulationPort;
  /** A depot's size (mm), for the preview under the pointer. */
  readonly radiusMm: number;
  #armed = false;

  constructor(port: SimulationPort, radiusMm: number) {
    super();
    this.#port = port;
    this.radiusMm = radiusMm;
  }

  /** The next click on the garden marks a depot. */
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
    this.#port.send({ type: 'PlaceDepot', x, z });
  }

  remove(slot: number): void {
    this.#port.send({ type: 'RemoveDepot', slot });
  }

  buildRampart(): void {
    this.#port.send({ type: 'BuildRampart' });
  }

  #set(armed: boolean): void {
    if (this.#armed === armed) return;
    this.#armed = armed;
    this.changed();
  }
}
