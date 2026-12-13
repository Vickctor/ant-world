/**
 * The world's regions (docs/ARCHITECTURE.md "Élőhelyek"): the garden surface and the nest
 * slice for now; plant stems and further garden parts join later. An id indexes the
 * pathfinder's graphs and the render snapshot's region byte.
 */
export const REGION_SURFACE = 0;
export const REGION_NEST = 1;
export type RegionId = number;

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
