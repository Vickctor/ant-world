import type { Unsubscribe } from '@domain/core/EventBus';

/**
 * A framework-free, subscribable view model (the `useSyncExternalStore` contract):
 * `getSnapshot` returns the same object until something changed, then a new one.
 */
export interface ViewModelSource<T> {
  readonly subscribe: (listener: () => void) => Unsubscribe;
  readonly getSnapshot: () => T;
}

/** A presenter that the PresenterScheduler refreshes (at most 4 times a second). */
export interface Refreshable {
  refresh(): void;
  /** Ends what it listens to, with the game. */
  dispose?(): void;
}
