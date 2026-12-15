import { type EpochMs, epochMs } from '@domain/core/units';
import type { WallClock } from '../ports/WallClock';
import {
  CLOCK_BACKWARDS_MS,
  GAP_MONOTONIC_MS,
  GAP_WALL_SKEW_MS,
  MAX_FRAME_CREDIT_MS,
} from './loopTiming';

/**
 * What happened since the previous frame:
 * - `normal`: ordinary frame time (`dtMs`), credited to the loop;
 * - `gap`: the tab was hidden, the machine slept or the game was closed (`gapMs`), handled
 *   by the GapPolicy; the frame's own share (`dtMs`, at most one frame's credit) is still
 *   credited, so a machine that draws slowly slows the game down instead of stopping it;
 * - `anomaly`: the machine's clock jumped backwards; nothing is credited.
 */
export type FrameKind = 'normal' | 'gap' | 'anomaly';

/**
 * Reads the real clocks once per frame, classifies the elapsed time, and keeps the game's
 * wall time (ADR-0018).
 *
 * The game's wall time is what the model's steps are stamped with. It follows the machine's
 * clock, but never runs backwards: when the clock is turned back, the game's wall time goes
 * on with monotonic time from where it was, and catches up once the machine's clock is ahead
 * of it again. So an absence is only ever credited for wall time the game has not lived
 * through yet, and turning the clock back and forth earns nothing.
 *
 * The results are kept in fields instead of a returned object, so sampling allocates nothing.
 */
export class TimeKeeper {
  readonly #clock: WallClock;
  #anchored = false;
  #lastMachineWall = 0;
  #lastMonotonic = 0;
  #wall = 0;
  #resumeWall: number | null = null;
  #dtMs = 0;
  #gapMs = 0;
  #anomalies = 0;
  #lastAnomalyMs = 0;

  constructor(clock: WallClock) {
    this.#clock = clock;
  }

  /** The game's wall time after the latest sample: never smaller than before. */
  get wallNow(): EpochMs {
    return epochMs(this.#wall);
  }

  /**
   * Live time of the frame: the monotonic time elapsed in a `normal` frame, at most one frame's
   * credit of it in a `gap` frame (the rest is `gapMs`), 0 in an `anomaly`.
   */
  get dtMs(): number {
    return this.#dtMs;
  }

  /** Length of the absence in a `gap` frame, beyond its live time (0 otherwise). */
  get gapMs(): number {
    return this.#gapMs;
  }

  /** How many times the machine's clock has jumped backwards this session. */
  get anomalies(): number {
    return this.#anomalies;
  }

  /** How far it jumped back the last time. */
  get lastAnomalyMs(): number {
    return this.#lastAnomalyMs;
  }

  /** How far the game's wall time is ahead of the machine's clock (0 while it is sane). */
  get clockOffsetMs(): number {
    return Math.max(0, this.#wall - this.#lastMachineWall);
  }

  /**
   * Continues a loaded game: the first sample measures from the saved wall time, so a cold
   * start goes down the same path as a tab coming back from the background.
   */
  resumeFrom(wallMs: EpochMs): void {
    this.#resumeWall = wallMs;
    this.#anchored = false;
  }

  /**
   * Debug (M2-05): the game's wall time jumps `ms` ahead, as if the player had been away that
   * long; it stays ahead of the machine's clock until the clock catches up (`clockOffsetMs`).
   */
  jump(ms: number): void {
    if (!(ms > 0)) throw new RangeError(`A jump must be forward: ${ms}`);
    this.#wall += ms;
  }

  sample(): FrameKind {
    const machineWall = this.#clock.nowEpochMs();
    const monotonic = this.#clock.monotonicMs();
    this.#dtMs = 0;
    this.#gapMs = 0;

    if (!this.#anchored) {
      this.#anchored = true;
      this.#lastMonotonic = monotonic;
      const resume = this.#resumeWall;
      this.#resumeWall = null;
      if (resume === null) {
        this.#wall = Math.max(this.#wall, machineWall);
        this.#lastMachineWall = machineWall;
        return 'normal';
      }
      // As if the last frame had been at the saved wall time, with no monotonic time since.
      this.#wall = Math.max(this.#wall, resume);
      this.#lastMachineWall = resume;
    }

    const monotonicDt = Math.max(0, monotonic - this.#lastMonotonic);
    const machineDt = machineWall - this.#lastMachineWall;
    const wallBefore = this.#wall;
    this.#lastMonotonic = monotonic;
    this.#lastMachineWall = machineWall;

    if (machineDt < -CLOCK_BACKWARDS_MS) {
      this.#anomalies += 1;
      this.#lastAnomalyMs = -machineDt;
      this.#wall = wallBefore + monotonicDt;
      return 'anomaly';
    }

    this.#wall = Math.max(wallBefore + monotonicDt, machineWall);
    // Wall time the game has not lived: a long frame (hidden tab), or more of it than the
    // monotonic clock explains (sleep, a closed game). A few seconds of it go unnoticed, as
    // they do while playing.
    const unlived = machineWall - wallBefore;
    if (
      unlived > 0 &&
      (monotonicDt > GAP_MONOTONIC_MS || unlived - monotonicDt > GAP_WALL_SKEW_MS)
    ) {
      // A long frame may also be a slow machine still drawing (software rendering), not an
      // absence: the frame keeps its live share, or the game would stand still (ADR-0018).
      this.#dtMs = Math.min(monotonicDt, MAX_FRAME_CREDIT_MS, unlived);
      this.#gapMs = unlived - this.#dtMs;
      return 'gap';
    }
    this.#dtMs = monotonicDt;
    return 'normal';
  }
}
