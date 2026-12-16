import type { Simulation } from '@domain/sim/Simulation';
import type { Trail } from '@domain/trail/Trail';
import type { TrailInfo, TrailsInfo } from '../gardenInfo';

/** What the player's pheromone trails are like (MS-06); a new object every time. */
export function trailsInfo({ trails, squads }: Simulation): TrailsInfo | null {
  if (!trails) return null;
  return { waiting: squads?.sheltering ?? false, trails: trails.list.map(trailInfo) };
}

function trailInfo(trail: Trail): TrailInfo {
  return {
    slot: trail.slot,
    points: trail.points,
    strength: trail.strength,
    laid: trail.lengthMm > 0 ? trail.laidMm / trail.lengthMm : 0,
    layers: trail.layers.length,
  };
}
