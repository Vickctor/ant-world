import { PRESENTER_INTERVAL_MS } from '../loop/loopTiming';
import type { Refreshable } from './ViewModelSource';

/**
 * Refreshes the presenters at most every 250 ms (4 Hz), driven by the game loop's frames.
 * Continuous values (meters, counts, clocks) reach the UI only this way, never per frame.
 */
export class PresenterScheduler {
  readonly #presenters: Refreshable[] = [];
  readonly #intervalMs: number;
  #lastRefresh = Number.NEGATIVE_INFINITY;

  constructor(intervalMs = PRESENTER_INTERVAL_MS) {
    this.#intervalMs = intervalMs;
  }

  add(presenter: Refreshable): void {
    this.#presenters.push(presenter);
  }

  /** Frame callback: refreshes everything if the interval has passed. */
  readonly onFrame = (monotonicMs: number): void => {
    if (monotonicMs - this.#lastRefresh < this.#intervalMs) {
      return;
    }
    this.#lastRefresh = monotonicMs;
    this.refreshNow();
  };

  refreshNow(): void {
    for (let i = 0; i < this.#presenters.length; i++) {
      this.#presenters[i]?.refresh();
    }
  }

  /** The game is over: every presenter lets go of what it listens to. */
  dispose(): void {
    for (const presenter of this.#presenters) presenter.dispose?.();
  }
}
