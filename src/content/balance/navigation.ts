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
  /**
   * The colony's garden needs more (M1-06): the scouts' waypoints, the food being hauled and
   * the entrance. A garden field is 20 KB, a nest field 180 KB.
   */
  colonyFields: { surface: 40, nest: 16, plant: 16, far: 24, fine: 6 },
  /**
   * The 20 m forest's fine grids (M7-02c2c2, ADR-0101): this many 50 cm regions get the
   * surface's cells where the ants walk, each let go 5 garden minutes after the last ant left.
   * A region's grid is 10 000 cells; a field on it 20 KB.
   */
  fineForest: { cellMm: 5, slots: 24, idleMs: 5 * 60_000 },
  /**
   * Crowding (M1-11): at most this many ants on, or walking to, one cell (a surface cell is
   * about an ant's width; two side by side still pass). A blocked ant that cannot step aside
   * pushes through once in this long, so no one waits for ever.
   */
  crowd: { cellCapacity: 2, patienceMs: 1_500 },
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
