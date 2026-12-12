import type { Unsubscribe } from '@domain/core/EventBus';
import type { Refreshable, ViewModelSource } from './ViewModelSource';

/**
 * Base of the presenters: holds the current view model and notifies subscribers only when
 * a refresh produced a different one, so React re-renders only on real changes.
 */
export abstract class Presenter<T extends object> implements ViewModelSource<T>, Refreshable {
  #snapshot: T;
  readonly #listeners = new Set<() => void>();

  protected constructor(initial: T) {
    this.#snapshot = initial;
  }

  readonly subscribe = (listener: () => void): Unsubscribe => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): T => this.#snapshot;

  refresh(): void {
    const next = this.compute(this.#snapshot);
    if (next !== this.#snapshot && !shallowEqual(next, this.#snapshot)) {
      this.#snapshot = next;
      for (const listener of this.#listeners) {
        listener();
      }
    }
  }

  /** Builds the view model from the model; may return `previous` when nothing changed. */
  protected abstract compute(previous: T): T;
}

function shallowEqual(a: object, b: object): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  for (const key of keys) {
    if (!Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) {
      return false;
    }
  }
  return true;
}
