import { type EpochMs, epochMs } from '@domain/core/units';
import type { WallClock } from '../ports/WallClock';
import { CLOCK_BACKWARDS_MS, GAP_MONOTONIC_MS, GAP_WALL_SKEW_MS } from './loopTiming';

/**
 * What happened since the previous frame:
 * - `normal`: ordinary frame time (`dtMs`), credited to the loop;
 * - `gap`: the tab was hidden or the machine slept (`gapMs`), handled by the GapPolicy;
 * - `anomaly`: the wall clock jumped backwards; the loop re-anchors and credits nothing.
 */
export type FrameKind = 'normal' | 'gap' | 'anomaly';

/**
 * Reads the real clocks once per frame and classifies the elapsed time. The results are
 * kept in fields instead of a returned object, so sampling allocates nothing.
 */
export class TimeKeeper {
  readonly #clock: WallClock;
  #lastWall = 0;
  #lastMonotonic = 0;
  #anchored = false;
  #wallNow = 0;
  #dtMs = 0;
  #gapMs = 0;

  constructor(clock: WallClock) {
    this.#clock = clock;
  }

  /** Wall time of the latest sample. */
  get wallNow(): EpochMs {
    return epochMs(this.#wallNow);
  }

  /** Monotonic time elapsed in a `normal` frame (0 otherwise). */
  get dtMs(): number {
    return this.#dtMs;
  }

  /** Length of the absence in a `gap` frame (0 otherwise). */
  get gapMs(): number {
    return this.#gapMs;
  }

  sample(): FrameKind {
    const wall = this.#clock.nowEpochMs();
    const monotonic = this.#clock.monotonicMs();
    this.#wallNow = wall;
    this.#dtMs = 0;
    this.#gapMs = 0;
    if (!this.#anchored) {
      this.#anchor(wall, monotonic);
      return 'normal';
    }
    const wallDt = wall - this.#lastWall;
    const monotonicDt = monotonic - this.#lastMonotonic;
    this.#anchor(wall, monotonic);

    if (wallDt < -CLOCK_BACKWARDS_MS) {
      return 'anomaly';
    }
    if (monotonicDt > GAP_MONOTONIC_MS || wallDt - monotonicDt > GAP_WALL_SKEW_MS) {
      this.#gapMs = Math.max(wallDt, monotonicDt);
      return 'gap';
    }
    this.#dtMs = Math.max(0, monotonicDt);
    return 'normal';
  }

  #anchor(wall: number, monotonic: number): void {
    this.#lastWall = wall;
    this.#lastMonotonic = monotonic;
    this.#anchored = true;
  }
}
