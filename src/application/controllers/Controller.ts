import type { Unsubscribe } from '@domain/core/EventBus';

/** Base of the controllers whose own state the presenters and the 3D view follow. */
export abstract class Controller {
  readonly #listeners = new Set<() => void>();

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  protected changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
