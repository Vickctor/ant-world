import { Controller } from './Controller';

/** Base of the controllers of a card that one thing at a time opens: `T` says which. */
export abstract class CardController<T extends string | number> extends Controller {
  #opened: T | null = null;

  /** What the open card is about, or null. */
  get opened(): T | null {
    return this.#opened;
  }

  close(): void {
    this.setOpened(null);
  }

  protected setOpened(opened: T | null): void {
    if (opened === this.#opened) return;
    this.#opened = opened;
    this.changed();
  }
}
