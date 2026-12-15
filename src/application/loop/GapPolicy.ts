import type { EpochMs } from '@domain/core/units';

/**
 * Decides what happens to time the loop could not simulate live (docs/ARCHITECTURE.md
 * "Réskezelés és távollét"). An absence (a hidden tab, a sleeping machine, a closed game) is
 * caught up from M2-05 (ADR-0037): the loop takes no live steps while the policy is `busy`,
 * and gives it a slice of every frame to `work` in. Frames too slow to keep up are dropped:
 * catching them up would only fall further behind.
 */
export interface GapPolicy {
  /** `gapMs` of wall time the game did not live, up to `nowWall`. */
  handle(gapMs: number, nowWall: EpochMs): void;
  /** Time the machine was too slow to step live: it is let go. */
  drop(lateMs: number): void;
  /** A catch-up runs: no live steps, no time credited, until it is done. */
  readonly busy: boolean;
  /** Works on the running catch-up for one slice of a frame. */
  work(): void;
}
