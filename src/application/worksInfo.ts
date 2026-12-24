import type { JobBoard } from '@domain/labor/JobBoard';
import type { Simulation } from '@domain/sim/Simulation';
import { depotFoodId } from '@domain/works/DepotStore';
import { entranceInfo } from './entranceInfo';

export interface DepotInfo {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  /** How much of its wall stands, 0 … 1; at 1 the haulers use it. */
  readonly built: number;
  /** The food in it (mg), and what it holds. */
  readonly storedMg: number;
  readonly capacityMg: number;
  readonly spoiled: boolean;
  /** A strong guard post keeps the robbers off. */
  readonly guarded: boolean;
}

/** The nest's second way out (M8-04): its place in the garden, and in the slice's columns. */
export interface SecondEntranceInfo {
  readonly x: number;
  readonly z: number;
  readonly xVoxel: number;
  /** How far the holes are filled with soil, as the entrance's (`EntranceInfo.filled`). */
  readonly filled: number;
}

/** The earthworks in the garden (M8-03). */
export interface WorksInfo {
  /** How much of the rampart stands, 0 … 1; null: not asked for. */
  readonly rampart: number | null;
  readonly depots: readonly DepotInfo[];
  /** Null: not dug through. */
  readonly secondEntrance: SecondEntranceInfo | null;
  /** The builders are at work: there is soil for them. */
  readonly building: boolean;
}

export function worksInfo(sim: Simulation, jobs: JobBoard | null): WorksInfo | null {
  const { works, food, squads } = sim;
  if (!works) return null;
  const { second } = works.doors;
  return {
    secondEntrance: second && { ...second, filled: entranceInfo(sim)?.filled ?? 0 },
    rampart: works.rampart?.share ?? null,
    building: jobs?.find('build', 0) != null,
    depots: works.depots.map(({ slot, ring }) => {
      const stock = food?.byId(depotFoodId(slot));
      return {
        ...{ slot, x: ring.x, z: ring.z, built: ring.share },
        storedMg: stock?.leftMg ?? 0,
        capacityMg: works.rules.depots.capacityMg,
        spoiled: stock?.spoiled ?? false,
        guarded: squads?.guards?.covers(ring.x, ring.z) ?? false,
      };
    }),
  };
}
