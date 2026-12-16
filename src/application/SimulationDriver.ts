import type { EpochMs } from '@domain/core/units';

/** The stepping side of the simulation, used only by the GameLoop (and later the catch-up run). */
export interface SimulationDriver {
  /** Motion time advanced by one step, in milliseconds. */
  readonly stepMs: number;
  /**
   * One step at wall time `wallMs`; `aheadMs`: how much further the garden's clock runs than
   * the wall's in it, when the game is played faster (MS-01).
   */
  step(wallMs: EpochMs, aheadMs?: number): void;
  /**
   * The game is paused at wall time `wallMs` (MS-01): nothing moves and the garden's clock
   * stands, but the player's commands take effect.
   */
  hold(wallMs: EpochMs): void;
  /** Delivers the events of the steps taken since the last flush. */
  flushEvents(): void;
}
