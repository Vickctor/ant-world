import type { EpochMs } from '@domain/core/units';

/** The stepping side of the simulation, used only by the GameLoop (and later the catch-up run). */
export interface SimulationDriver {
  /** Motion time advanced by one step, in milliseconds. */
  readonly stepMs: number;
  step(wallMs: EpochMs): void;
  /** Delivers the events of the steps taken since the last flush. */
  flushEvents(): void;
}
