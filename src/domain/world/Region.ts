/**
 * The world's regions (docs/ARCHITECTURE.md "Élőhelyek"): the garden surface, the nest slice
 * and, since M1-07, the garden's plants, one region each from `REGION_PLANT` on. An id indexes
 * the pathfinder's graphs. The render snapshot's region byte says where an ant is drawn: a
 * plant's ants are drawn with the garden's.
 */
export const REGION_SURFACE = 0;
export const REGION_NEST = 1;
/** The garden's first plant; plant k is `REGION_PLANT + k`. */
export const REGION_PLANT = 2;
export type RegionId = number;

/** Where ants in `region` are drawn: the garden or the nest slice. */
export function shownRegion(region: RegionId): RegionId {
  return region === REGION_NEST ? REGION_NEST : REGION_SURFACE;
}

/** One cell of one region. */
export interface RegionCell {
  readonly region: RegionId;
  readonly cell: number;
}

/** Joins a cell of one region to a cell of another (the nest entrance, a stem's foot). */
export interface Portal {
  readonly a: RegionCell;
  readonly b: RegionCell;
}
