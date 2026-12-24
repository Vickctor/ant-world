import type { Simulation } from '@domain/sim/Simulation';
import { knownArea } from '@domain/world/groundCommandHandlers';

/** An area of the foraging grounds, as the player sees it (MJ-01). */
export interface GroundInfo {
  readonly area: number;
  /** Its middle (mm). */
  readonly x: number;
  readonly z: number;
  /** An ant has been to it; the others' richness is not told. */
  readonly known: boolean;
  /** How rich it is now, 0 (exhausted) … 1.4; the ground round the nest is 1 when rested. */
  readonly richness: number;
  /** How exhausted it is, 0 … 1. */
  readonly tired: number;
}

/** The foraging grounds (MJ-01): every area, row by row, and where the gatherers go now. */
export interface GroundsInfo {
  readonly side: number;
  readonly areaMm: number;
  /** The nest's own area. */
  readonly home: number;
  /** Where the player sent the gatherers; the nest's own area without a choice. */
  readonly chosen: number;
  readonly areas: readonly GroundInfo[];
}

/** The `Grounds` answer; null without a garden. */
export function groundsInfo(sim: Simulation): GroundsInfo | null {
  const grounds = sim.grounds;
  if (!grounds) return null;
  const regions = sim.sight?.far ?? null;
  const areas: GroundInfo[] = [];
  for (let area = 0; area < grounds.count; area++) {
    const known = knownArea(grounds, regions, area);
    areas.push({
      area,
      x: grounds.middleX(area),
      z: grounds.middleZ(area),
      known,
      richness: known ? grounds.richness(area) : 0,
      tired: known ? grounds.tired(area) : 0,
    });
  }
  const { side, areaMm } = grounds.balance;
  return { side, areaMm, home: grounds.home, chosen: grounds.chosen ?? grounds.home, areas };
}
