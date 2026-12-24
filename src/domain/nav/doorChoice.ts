import { REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import { UNREACHABLE } from './NavGraph';
import type { Pathfinder, PlacedSides, WayFrom } from './Pathfinder';

/** Millimetres per field step in the nest and in the garden. */
export interface DoorScale {
  readonly nest: number;
  readonly surface: number;
}

type Fields = Pick<Pathfinder, 'field'>;

/** Whether a portal between these two is a way into or out of the nest. */
export function isDoor(a: RegionId, b: RegionId): boolean {
  return (a === REGION_NEST && b === REGION_SURFACE) || (a === REGION_SURFACE && b === REGION_NEST);
}

/**
 * Of the nest's ways out (or in, by `doors`), the one the ant's whole way is shorter by (M8-04,
 * ADR-0148): along the fields to it, so that as the ant walks there it stays the best one;
 * beyond it along the nest's field to the goal, or straight to (x, z) in the garden. Null when
 * the ant is cut off from all of them. Allocates nothing.
 */
export function shorterDoor(
  paths: Fields,
  scale: DoorScale,
  doors: readonly PlacedSides[],
  x: number,
  z: number,
  ant: WayFrom,
): PlacedSides | null {
  let best: PlacedSides | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const door of doors) {
    const { here, there } = door;
    const to = fieldMm(paths, scale, here.region, here.cell, ant.cell);
    const on =
      here.region === REGION_NEST
        ? Math.hypot(door.x - x, door.z - z)
        : fieldMm(paths, scale, REGION_NEST, ant.goal, there.cell);
    if (to + on >= least) continue;
    least = to + on;
    best = door;
  }
  return best;
}

/** The way from `cell` to `goal` along the region's field (mm); +∞ when it is cut off. */
function fieldMm(
  paths: Fields,
  scale: DoorScale,
  region: RegionId,
  goal: number,
  cell: number,
): number {
  const left = paths.field(region, goal).get(cell);
  if (left >= UNREACHABLE) return Number.POSITIVE_INFINITY;
  return left * (region === REGION_NEST ? scale.nest : scale.surface);
}
