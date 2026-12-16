import type { Unsubscribe } from '@domain/core/EventBus';
import { epochMs } from '@domain/core/units';
import type { FrameScheduler } from '../ports/FrameScheduler';
import type { WallClock } from '../ports/WallClock';
import type { SimulationDriver } from '../SimulationDriver';
import type { FrameStats } from './FrameStats';
import type { GapPolicy } from './GapPolicy';
import {
  LOOP_SPEEDS,
  type LoopSpeed,
  MAX_FAST_WORK_MS,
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
 * frame), and what is left over is either kept for the next frame or let go. An absence goes
 * to the gap policy; while it catches one up (M2-05), the frames give it a slice each instead
 * of live steps, and the frame listeners (presenters, saving, the view) still run.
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
  /** Steps of this frame still to come after the one being taken. */
  #stepsLeft = 0;

  constructor(deps: GameLoopDeps) {
    this.#deps = deps;
  }

  get running(): boolean {
    return this.#stop !== null;
  }

  /**
   * Paused (MS-01): no steps are taken and the garden's clock stands, but the frames, the HUD
   * and the player's commands keep working.
   */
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

  /** Takes exactly one step (debug, while paused); none while an absence is caught up. */
  stepOnce(): void {
    if (this.#deps.gaps.busy) return;
    this.#guarded(() => {
      const { driver, timeKeeper } = this.#deps;
      // The pause moved the wall on already: the step brings the garden's time itself.
      driver.step(timeKeeper.wallNow, driver.stepMs);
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
    const { clock, stats } = this.#deps;
    this.#credit();
    const before = clock.monotonicMs();
    const steps = this.#deps.gaps.busy ? this.#catchUp() : this.#stepLive();
    if (steps < 0) return;
    const after = clock.monotonicMs();
    const frameMs = Number.isNaN(this.#lastMonotonic) ? 0 : before - this.#lastMonotonic;
    this.#lastMonotonic = before;
    stats.record(frameMs, after - before, steps);
    for (let i = 0; i < this.#listeners.length; i++) {
      this.#listeners[i]?.(after);
    }
  };

  /** Credits the frame's time; an absence goes to the gap policy. */
  #credit(): void {
    const { timeKeeper, gaps } = this.#deps;
    const kind = timeKeeper.sample();
    if (this.#paused || kind === 'anomaly') {
      this.#accumulatorMs = 0;
      return;
    }
    // The absence goes to the policy; the frame's own live share is stepped, unless the
    // policy catches the absence up (from where the model stands to now, the frame included).
    if (kind === 'gap') gaps.handle(timeKeeper.gapMs, timeKeeper.wallNow);
    if (gaps.busy) this.#accumulatorMs = 0;
    else this.#accumulatorMs += Math.min(timeKeeper.dtMs, MAX_FRAME_CREDIT_MS) * this.#speed;
  }

  /** The credited steps, a few at most; returns how many, or -1 when the model failed. */
  #stepLive(): number {
    const { driver, gaps, clock } = this.#deps;
    const stepMs = driver.stepMs;
    if (this.#paused) return this.#hold();
    const maxSteps = MAX_STEPS_PER_FRAME * this.#speed;
    const startedAt = clock.monotonicMs();
    const due = Math.min(maxSteps, Math.floor(this.#accumulatorMs / stepMs));
    let steps = 0;
    while (this.#accumulatorMs >= stepMs && steps < maxSteps) {
      if (this.#speed > 1 && clock.monotonicMs() - startedAt >= MAX_FAST_WORK_MS) break;
      this.#stepsLeft = due - steps - 1;
      if (!this.#guarded(this.#stepNow)) return -1;
      this.#accumulatorMs -= stepMs;
      steps++;
    }
    if (this.#accumulatorMs >= stepMs) {
      // Too far behind to catch up live: the excess is let go, the fraction is kept.
      const excess = this.#accumulatorMs - (this.#accumulatorMs % stepMs);
      this.#accumulatorMs -= excess;
      gaps.drop(excess);
    }
    if (steps > 0) this.#flush();
    return steps;
  }

  /** A paused frame: the commands take effect, and no time passes. */
  #hold(): number {
    if (!this.#guarded(this.#holdNow)) return -1;
    this.#flush();
    return 0;
  }

  readonly #holdNow = (): void => {
    this.#deps.driver.hold(this.#deps.timeKeeper.wallNow);
  };

  /**
   * A slice of the running catch-up instead of live steps; -1 when the model failed. It runs
   * on while paused: the pause holds the live time, and a half-caught-up absence would leave
   * the model between its two kinds of work (and the saving waiting for it).
   */
  #catchUp(): number {
    this.#accumulatorMs = 0;
    return this.#guarded(this.#work) ? 0 : -1;
  }

  readonly #work = (): void => {
    this.#deps.gaps.work();
  };

  readonly #stepNow = (): void => {
    const { driver, timeKeeper } = this.#deps;
    const wallNow = timeKeeper.wallNow;
    if (this.#speed === 1) {
      driver.step(wallNow);
      return;
    }
    // Faster: every step has its own share of the frame's wall time, and the garden's clock
    // runs the rest of the step ahead, so the steps are the same as at the normal speed.
    const shareMs = driver.stepMs / this.#speed;
    driver.step(epochMs(wallNow - this.#stepsLeft * shareMs), driver.stepMs - shareMs);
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
