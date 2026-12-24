import type { JobBoard } from '@domain/labor/JobBoard';
import type { Simulation } from '@domain/sim/Simulation';
import type { Trail } from '@domain/trail/Trail';
import type { TrailInfo, TrailsInfo } from '../gardenInfo';

/** What the player's pheromone trails are like (MS-06); a new object every time. */
export function trailsInfo(
  { trails, squads }: Simulation,
  jobs: JobBoard | null,
): TrailsInfo | null {
  if (!trails) return null;
  return {
    waiting: squads?.sheltering ?? false,
    building: jobs?.find('build', 0) != null,
    trails: trails.list.map(trailInfo),
  };
}

function trailInfo(trail: Trail): TrailInfo {
  return {
    slot: trail.slot,
    points: trail.points,
    strength: trail.strength,
    laid: trail.lengthMm > 0 ? trail.laidMm / trail.lengthMm : 0,
    layers: trail.layers.length,
    roof: trail.roof?.share ?? null,
  };
}
