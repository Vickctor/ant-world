import type { BrainContext } from './brain/BrainContext';

/**
 * How the colony's work is carried out (docs/ARCHITECTURE.md "Munka: élőben és
 * távollétben"): the one seam between live play and time away. Live, `AgentLabor` walks
 * every ant; the time-away `ThroughputLabor` (M2-05) works from workers × load ÷ trip time.
 * The demand planner, the allocator and `WorldOps` are shared.
 */
export interface LaborModel {
  step(ctx: BrainContext): void;
}
