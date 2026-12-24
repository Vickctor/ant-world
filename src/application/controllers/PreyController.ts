import { CardController } from './CardController';

/** The insect whose card is open (MS-08): the player's view, not model state. */
export class PreyController extends CardController<number> {
  #shown: number | null = null;

  open(id: number): void {
    this.setOpened(id);
  }

  /** Opens its card, and the garden's camera turns to it (MS-11). */
  show(id: number): void {
    this.#shown = id;
    this.setOpened(id);
  }

  /** The insect the camera is to turn to, once, or null. */
  get toShow(): number | null {
    return this.#shown;
  }

  /** The camera is on it. */
  shown(): void {
    this.#shown = null;
  }

  override close(): void {
    this.#shown = null;
    super.close();
  }
}
