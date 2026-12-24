import type { BuildSites } from '../../works/BuildSite';
import type { WorldOps } from '../WorldOps';
import type { AwayStep, Spot } from './AwayStep';
import type { AwayTrips } from './AwayTrips';

export interface AwayBuildingParts {
  readonly ops: WorldOps;
  readonly trips: AwayTrips;
  readonly sites: BuildSites;
  readonly entrance: Spot;
  /** The volume of a pellet (mm³). */
  readonly pelletMm3: number;
  /** What the walking ants build against this model. */
  readonly efficiency: number;
}

/**
 * Building the earthworks while the colony is away (M8-02, ADR-0146): as many pellets as the
 * builders bring in the step (builders × time ÷ trip), taken from the mound and put on the works
 * in their order, as live. What is less than a pellet waits for the next step.
 */
export class AwayBuilding {
  readonly #parts: AwayBuildingParts;
  readonly #spot = { x: 0, z: 0 };
  /** The builders' time not yet used up (ms). */
  #owedMs = 0;

  constructor(parts: AwayBuildingParts) {
    this.#parts = parts;
  }

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.#owedMs = 0;
  }

  /** `busy` builders for the step. */
  build(step: AwayStep, busy: number): void {
    const { sites, ops, pelletMm3, efficiency } = this.#parts;
    this.#owedMs += Math.max(0, busy) * step.dtMs * efficiency;
    for (let site = sites.next(); site; site = sites.next()) {
      const tripMs = this.#tripMs(step);
      if (this.#owedMs < tripMs) return;
      if (!ops.takeSoil(pelletMm3)) break;
      this.#owedMs -= tripMs;
      site.add(1, step.events);
    }
    // Nothing left to build, or no soil: their time is not saved up.
    this.#owedMs = 0;
  }

  /** To where the next pellet goes, and back. */
  #tripMs({ outdoorPace }: AwayStep): number {
    const { sites, trips, entrance } = this.#parts;
    const spot = this.#spot;
    sites.next()?.spot(0, spot);
    return trips.buildMs(Math.hypot(spot.x - entrance.x, spot.z - entrance.z), outdoorPace);
  }
}
