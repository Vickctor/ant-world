import type { EpochMs } from '@domain/core/units';

/** The real clocks. Only the application layer reads them; the domain gets times handed over. */
export interface WallClock {
  /** Wall-clock time (Date.now): absence and time of day. Can jump when the user changes it. */
  nowEpochMs(): EpochMs;
  /** Monotonic time (performance.now): frame durations. Never jumps backwards. */
  monotonicMs(): number;
}
