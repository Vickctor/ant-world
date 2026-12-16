import type { Unsubscribe } from '@domain/core/EventBus';

/** The insect whose card is open (MS-08): the player's view, not model state. */
export class PreyController {
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;
  #shown: number | null = null;

  /** The picked insect's id, or null. */
  get opened(): number | null {
    return this.#opened;
  }

  open(id: number): void {
    this.#set(id);
  }

  /** Opens its card, and the garden's camera turns to it (MS-11). */
  show(id: number): void {
    this.#shown = id;
    this.#set(id);
  }

  /** The insect the camera is to turn to, once, or null. */
  get toShow(): number | null {
    return this.#shown;
  }

  /** The camera is on it. */
  shown(): void {
    this.#shown = null;
  }

  close(): void {
    this.#shown = null;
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
