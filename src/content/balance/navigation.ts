/**
 * Navigation and walking (docs/ARCHITECTURE.md "Navigáció", ADR-0015). Millimetres and
 * seconds.
 */
export const NAVIGATION = {
  /** The surface grid's cell edge: about an ant's width, fine enough for stones and stems. */
  surfaceCellMm: 5,
  /** How far an ant's centre keeps from an obstacle's edge: half its width. */
  antClearanceMm: 1.5,
  /** On the surface an ant looks this many cells down the field for a straight line. */
  lookaheadCells: 4,
  /** Distance fields kept per region (least recently used goes). */
  fieldsPerRegion: 16,
} as const;

/**
 * The measurement scene's wandering ants (M0-08): placeholder behaviour until the colony's
 * jobs arrive (M1-06). Lasius niger workers walk about 1–2 cm/s.
 */
export const WANDER = {
  speedMmPerS: [10, 16],
  pauseMs: [400, 2_500],
  /** Waypoints on the surface, besides the nest entrance. */
  surfaceGoals: 10,
} as const;
