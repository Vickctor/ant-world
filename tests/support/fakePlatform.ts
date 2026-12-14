import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { WallClock } from '@application/ports/WallClock';
import { type EpochMs, epochMs } from '@domain/core/units';
import type { Calendar } from '@domain/time/Calendar';

/** A calendar whose clock stands still: the same time of day, whatever the garden's time. */
export class StillCalendar implements Calendar {
  readonly #minute: number;
  readonly #day: number;

  constructor(minute: number, dayOfYear: number) {
    this.#minute = minute;
    this.#day = dayOfYear;
  }

  minuteOfDay(): number {
    return this.#minute;
  }

  daylightSavingMin(): number {
    return 0;
  }

  dayOfYear(): number {
    return this.#day;
  }
}

/**
 * The garden's calendar in the scenarios (M1-12): always half past ten on a June morning, the
 * dew dried off and the midday rest not yet begun, so a scenario that is not about the time of
 * day runs the same however long it runs.
 */
export const DAYTIME_CALENDAR = new StillCalendar(10 * 60 + 30, 166);

/** A clock the test moves by hand. Wall and monotonic time advance together unless told otherwise. */
export class FakeClock implements WallClock {
  wall = 1_800_000_000_000;
  monotonic = 0;

  nowEpochMs(): EpochMs {
    return epochMs(this.wall);
  }

  monotonicMs(): number {
    return this.monotonic;
  }

  advance(ms: number): void {
    this.wall += ms;
    this.monotonic += ms;
  }
}

/** Frames on demand: `frame(dtMs)` advances the clock and runs one frame. */
export class ManualFrames implements FrameScheduler {
  #onFrame: (() => void) | null = null;
  readonly #clock: FakeClock;

  constructor(clock: FakeClock) {
    this.#clock = clock;
  }

  get running(): boolean {
    return this.#onFrame !== null;
  }

  start(onFrame: () => void): () => void {
    this.#onFrame = onFrame;
    return () => {
      this.#onFrame = null;
    };
  }

  frame(dtMs = 1_000 / 60): void {
    this.#clock.advance(dtMs);
    this.#onFrame?.();
  }

  frames(count: number, dtMs = 1_000 / 60): void {
    for (let i = 0; i < count; i++) {
      this.frame(dtMs);
    }
  }
}
