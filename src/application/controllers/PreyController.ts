import type { Unsubscribe } from '@domain/core/EventBus';

/** The insect whose card is open (MS-08): the player's view, not model state. */
export class PreyController {
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;

  /** The picked insect's id, or null. */
  get opened(): number | null {
    return this.#opened;
  }

  open(id: number): void {
    this.#set(id);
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
