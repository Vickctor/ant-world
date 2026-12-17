/**
 * The vertical nest slice under the entrance (ADR-0011, ADR-0015, docs/ARCHITECTURE.md
 * "Méretek"), with the hand-drawn starting nest. Sizes are in voxels; the voxel edge is a
 * parameter. Depths are measured from the top (the ground) down; the cut face is the slice's
 * front, and tunnels and chambers open onto it, so the player sees every cavity.
 */
export const NEST_SLICE = {
  voxelMm: 2,
  widthVoxels: 150,
  /** From the surface down. */
  depthVoxels: 100,
  /** Front to back: the slice is thin, so the camera sees every tunnel. */
  thicknessVoxels: 6,
  /** Meshing chunks: 5 × 4 chunks over the slice. */
  chunkVoxels: [32, 32, 6],
  /** Blur passes before meshing (0–2): one rounds the voxel steps, two melt small details. */
  meshSmoothIterations: 1,
  /** The soil around the slice, at its sides, bottom and back. */
  outsideMaterial: 'loam',
  /** Layers from the top; each reaches down to the next. Their borders wave by this much. */
  strata: [
    { material: 'humus', fromTopVoxels: 0 },
    { material: 'loam', fromTopVoxels: 8 },
    { material: 'sand', fromTopVoxels: 44 },
    { material: 'clay', fromTopVoxels: 76 },
  ],
  strataWaveVoxels: 2,
  /** Stones in the soil (centre x, depth, z; radii), not diggable. */
  stones: [
    { centre: [20, 66, 2], radii: [4, 3, 3] },
    { centre: [128, 44, 3], radii: [5, 4, 3] },
    { centre: [117, 14, 3], radii: [3, 2, 3] },
    { centre: [63, 86, 2], radii: [4, 3, 3] },
  ],
  /** How far tunnels and chambers reach back from the cut face. */
  tunnelDepthVoxels: 3,
  chamberDepthVoxels: 4,
  /** The entrance shaft leaves the top here (x). */
  entranceXVoxel: 75,
  /** Tunnels: from (x, depth) to (x, depth), radius; the first one opens the entrance. */
  tunnels: [
    [75, -3, 72, 12, 1.3],
    [72, 12, 57, 17, 1.2],
    [72, 12, 84, 30, 1.2],
    [84, 30, 91, 31, 1.2],
    [84, 30, 62, 50, 1.2],
    [62, 50, 55, 52, 1.2],
    [62, 50, 78, 68, 1.2],
    [78, 68, 85, 70, 1.2],
    [45, 52, 27, 39, 1.1],
  ],
  /**
   * Chambers: centre (x, depth), radii (x, y) and what the colony keeps there. The starting
   * nest has a brood chamber, deep enough to stay warm, and a store chamber near the entrance;
   * and from M2-02 a second, shallow brood chamber, where the soil dries and wets sooner, so
   * the nurses can keep each stage of the young where the moisture suits it (ADR-0032). It
   * comes last: the chambers with a purpose are the nest's zones in this order, and a save
   * names the queen's by its place among them.
   */
  chambers: [
    { centre: [97, 31], radii: [7, 3], purpose: 'store' },
    { centre: [50, 52], radii: [8, 3.5], purpose: 'brood' },
    { centre: [91, 70], radii: [7, 3], purpose: null },
    { centre: [24, 38], radii: [5, 2.5], purpose: null },
    { centre: [50, 18], radii: [6, 3], purpose: 'brood' },
  ],
  /**
   * The sun chamber (M3-02b, ADR-0057), dug once the colony makes that upgrade: centre
   * (x, depth) and radii, just under the flat stone of the garden (`GARDEN_PATCH.stones`),
   * beside the entrance shaft.
   */
  sunChamber: { centre: [97, 8], radii: [5, 2] },
} as const;

/**
 * A nest started in fresh soil (M3-04, ADR-0077; the owner's choice): the entrance shaft and
 * the small chamber the queen dug after her nuptial flight, where the young and the stores lie
 * together. Everything else the colony digs: first a brood chamber at `firstChamber`, by
 * itself, then whatever the player marks. A Lasius niger queen digs her founding chamber a few
 * centimetres down (estimate); this one is 2.4–3.6 cm deep, in the loam under the humus.
 */
export const FRESH_SLICE = {
  ...NEST_SLICE,
  tunnels: [[75, -3, 74, 12, 1.3]],
  chambers: [{ centre: [72, 15], radii: [7, 3], purpose: 'founding' }],
  /**
   * The brood chamber the colony digs first, without a mark (x, depth; its size is a marked
   * brood chamber's): below the reach of the rain that runs in at the entrance (36 voxels,
   * MS-07), so its young do not drown, and still in the loam, where its roof holds.
   */
  firstChamber: { purpose: 'brood', centre: [60, 38] },
} as const;
