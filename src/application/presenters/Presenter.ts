import type { Unsubscribe } from '@domain/core/EventBus';
import { keepSame } from './keepSame';
import type { Refreshable, ViewModelSource } from './ViewModelSource';

/**
 * Base of the presenters: holds the current view model and notifies subscribers only when
 * a refresh says something else (`keepSame`), so React re-renders only on real changes and
 * `compute` may simply build everything anew.
 */
export abstract class Presenter<T extends object> implements ViewModelSource<T>, Refreshable {
  #snapshot: T;
  readonly #listeners = new Set<() => void>();
  readonly #stops: Unsubscribe[] = [];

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
    const next = keepSame(this.#snapshot, this.compute(this.#snapshot));
    if (next === this.#snapshot) return;
    this.#snapshot = next;
    for (const listener of this.#listeners) listener();
  }

  /** Takes over what the presenter listens to: `dispose` ends it. */
  protected listen(...stops: readonly Unsubscribe[]): void {
    this.#stops.push(...stops);
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
    this.#stops.length = 0;
  }

  /** Builds the view model from the model; `previous` spares costly work where nothing changed. */
  protected abstract compute(previous: T): T;
}
