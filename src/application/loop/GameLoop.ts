import type { Unsubscribe } from '@domain/core/EventBus';
import type { FrameScheduler } from '../ports/FrameScheduler';
import type { WallClock } from '../ports/WallClock';
import type { SimulationDriver } from '../SimulationDriver';
import type { FrameStats } from './FrameStats';
import type { GapPolicy } from './GapPolicy';
import {
  LOOP_SPEEDS,
  type LoopSpeed,
  MAX_FRAME_CREDIT_MS,
  MAX_STEPS_PER_FRAME,
} from './loopTiming';
import type { TimeKeeper } from './TimeKeeper';

/** Called after every frame with the monotonic time (presenters, later the renderer). */
export type FrameListener = (monotonicMs: number) => void;

export interface GameLoopDeps {
  readonly driver: SimulationDriver;
  readonly timeKeeper: TimeKeeper;
  readonly frames: FrameScheduler;
  readonly clock: WallClock;
  readonly gaps: GapPolicy;
  readonly stats: FrameStats;
  /** Called once if stepping the simulation throws; the loop stops, the state is suspect. */
  readonly onFatal: (error: unknown) => void;
  /** Called when an event handler throws; the loop keeps running. */
  readonly onHandlerError: (error: unknown) => void;
}

/**
 * Fixed-step game loop with an accumulator (docs/ARCHITECTURE.md "Képkocka"):
 * real frame time is credited (capped), whole 20 ms steps are taken (at most a few per
 * frame), and what is left over is either kept for the next frame or treated as a gap.
 *
 * The frame path allocates nothing: listeners are stored in an array and called by index.
 */
export class GameLoop {
  readonly #deps: GameLoopDeps;
  readonly #listeners: FrameListener[] = [];
  #stop: (() => void) | null = null;
  #accumulatorMs = 0;
  #paused = false;
  #speed: LoopSpeed = 1;
  #lastMonotonic = Number.NaN;

  constructor(deps: GameLoopDeps) {
    this.#deps = deps;
  }

  get running(): boolean {
    return this.#stop !== null;
  }

  /** Debug pause: no steps are taken, but frames (and the HUD) keep running. */
  get paused(): boolean {
    return this.#paused;
  }

  get speed(): LoopSpeed {
    return this.#speed;
  }

  /**
   * The time credited but not stepped yet (ms of game time, less than a step), saved with the
   * game so a loaded one steps when this one would have (M2-02b).
   */
  get pendingMs(): number {
    return this.#accumulatorMs;
  }

  /** Progress between the last two steps (0..1), for render interpolation. */
  get alpha(): number {
    return this.#accumulatorMs / this.#deps.driver.stepMs;
  }

  start(): void {
    if (this.#stop === null) {
      this.#stop = this.#deps.frames.start(this.frame);
    }
  }

  stop(): void {
    this.#stop?.();
    this.#stop = null;
  }

  /** Continues a loaded game: the time its loop had credited but not stepped (M2-02b). */
  resume(pendingMs: number): void {
    this.#accumulatorMs = Math.min(Math.max(0, pendingMs), this.#deps.driver.stepMs);
  }

  setPaused(paused: boolean): void {
    this.#paused = paused;
    this.#accumulatorMs = 0;
  }

  setSpeed(speed: LoopSpeed): void {
    if (!LOOP_SPEEDS.includes(speed)) {
      throw new RangeError(`Unsupported loop speed: ${speed}`);
    }
    this.#speed = speed;
  }

  /** Takes exactly one step (debug, while paused). */
  stepOnce(): void {
    this.#guarded(() => {
      this.#deps.driver.step(this.#deps.timeKeeper.wallNow);
    });
    this.#flush();
  }

  onFrame(listener: FrameListener): Unsubscribe {
    this.#listeners.push(listener);
    return () => {
      const index = this.#listeners.indexOf(listener);
      if (index >= 0) {
        this.#listeners.splice(index, 1);
      }
    };
  }

  /** One display frame. Public so tests and a manual scheduler can drive the loop. */
  readonly frame = (): void => {
    const { timeKeeper, driver, clock, gaps, stats } = this.#deps;
    const kind = timeKeeper.sample();
    const stepMs = driver.stepMs;

    if (this.#paused) {
      this.#accumulatorMs = 0;
    } else if (kind === 'anomaly') {
      this.#accumulatorMs = 0;
    } else {
      if (kind === 'gap') {
        // The absence goes to the policy; the frame's own live share is stepped below.
        gaps.handle(timeKeeper.gapMs, timeKeeper.wallNow);
      }
      this.#accumulatorMs += Math.min(timeKeeper.dtMs, MAX_FRAME_CREDIT_MS) * this.#speed;
    }

    const maxSteps = MAX_STEPS_PER_FRAME * this.#speed;
    const before = clock.monotonicMs();
    let steps = 0;
    while (this.#accumulatorMs >= stepMs && steps < maxSteps) {
      if (!this.#guarded(this.#stepNow)) {
        return;
      }
      this.#accumulatorMs -= stepMs;
      steps++;
    }
    if (this.#accumulatorMs >= stepMs) {
      // Too far behind to catch up live: the excess is a gap, the fraction is kept.
      const excess = this.#accumulatorMs - (this.#accumulatorMs % stepMs);
      this.#accumulatorMs -= excess;
      gaps.handle(excess, timeKeeper.wallNow);
    }
    const after = clock.monotonicMs();
    if (steps > 0) {
      this.#flush();
    }

    const frameMs = Number.isNaN(this.#lastMonotonic) ? 0 : before - this.#lastMonotonic;
    this.#lastMonotonic = before;
    stats.record(frameMs, after - before, steps);
    for (let i = 0; i < this.#listeners.length; i++) {
      this.#listeners[i]?.(after);
    }
  };

  readonly #stepNow = (): void => {
    this.#deps.driver.step(this.#deps.timeKeeper.wallNow);
  };

  /** Runs a simulation step; on failure stops the loop and reports once. */
  #guarded(action: () => void): boolean {
    try {
      action();
      return true;
    } catch (error) {
      this.stop();
      this.#deps.onFatal(error);
      return false;
    }
  }

  #flush(): void {
    try {
      this.#deps.driver.flushEvents();
    } catch (error) {
      this.#deps.onHandlerError(error);
    }
  }
}
