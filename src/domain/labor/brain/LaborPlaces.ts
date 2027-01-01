import type { BroodStage } from '../../colony/Brood';
import type { Colony } from '../../colony/Colony';
import type { RegionId } from '../../world/Region';

/** A garden plant the ants climb to its aphids (M1-07). */
export interface PlantPlaces {
  /** Its navigation region. */
  readonly region: RegionId;
  /** Its centre on the ground, and how far its rosette reaches (mm). */
  readonly x: number;
  readonly z: number;
  readonly reachMm: number;
  /** Cells beside the aphids. */
  readonly aphidCells: readonly number[];
  /** The aphids' seats in the order they fill them (`APHID_SEAT_FLOATS` each). */
  readonly seats: Float32Array;
  /** The cell beside each seat (M8-19). */
  readonly seatCells: readonly number[];
}

/** The midden on the garden (M1-10): its centre (mm) and the cells the cleaners drop at. */
export interface MiddenPlaces {
  readonly x: number;
  readonly z: number;
  readonly cells: readonly number[];
}

/**
 * A brood chamber's floor where the young lie (M2-02): cells by each stage's pile (its place
 * along the chamber, `BROOD_BALANCE.pileAt`).
 */
export interface BroodPlaces {
  readonly cells: Readonly<Record<BroodStage, readonly number[]>>;
}

/** The ground round the nest (MS-04): the entrance, how far it reaches (mm), its waypoints. */
export interface NearGround {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly cells: readonly number[];
}

/** The 20 m forest beyond the fine one, whose coarse grid the scouts walk out on (M7-02c2). */
export interface FarPlaces {
  readonly region: RegionId;
  readonly cells: SurfaceCells;
  /** Half the fine forest's side (mm): within it a waypoint is on the fine grid. */
  readonly innerHalfMm: number;
  /** The first of the fine grids lent there, and the grids (M7-02c2c). */
  readonly firstFine: RegionId;
  readonly fine: readonly SurfaceCells[];
}

/**
 * The 20 m forest's places when (x, z) lies beyond the fine forest (M7-02c2b): there an ant
 * walks its coarse grid. Null within the fine forest, or without the 20 m one.
 */
export function farAt(places: LaborPlaces, x: number, z: number): FarPlaces | null {
  const far = places.far;
  return far && Math.max(Math.abs(x), Math.abs(z)) >= far.innerHalfMm ? far : null;
}

/** The cells of the ground an ant in `region` walks on: a cell of another grid is none there. */
export function cellsUnder(
  places: LaborPlaces,
  surface: SurfaceCells,
  region: RegionId,
): SurfaceCells {
  const { far } = places;
  if (!far) return surface;
  return region === far.region ? far.cells : (far.fine[region - far.firstFine] ?? surface);
}

/** Where the queen is: the floor of the chamber she walked to (M8-21). */
export function queenFloor(places: LaborPlaces, { queen }: Colony): readonly number[] {
  const floor = queen ? places.chambers?.[queen.chamber] : null;
  return floor && floor.length > 0 ? floor : places.queen;
}

/** The places the colony's ants walk to (cells of the regions' navigation graphs). */
export interface LaborPlaces {
  /** Chamber floors the workers wander between inside. */
  readonly home: readonly number[];
  /** The store chamber's floor, where the food goes. */
  readonly store: readonly number[];
  /** The rest chambers' floors (M8-23): most with nothing to do stroll there. */
  readonly rest?: readonly number[];
  /** The waste chambers' floors (M8-24): the cleaners take the waste out from there. */
  readonly waste?: readonly number[];
  /** The queen's chamber when the game began, where the chambers' floors are not known. */
  readonly queen: readonly number[];
  /** Scouts' waypoints in the garden. */
  readonly patrol: readonly number[];
  /** Where the gatherers with nothing to do look (MS-04); without it, wherever scouts do. */
  readonly near?: NearGround;
  /** The wider grounds they look in by wider scouting's levels (M5-04), the first level first. */
  readonly wider?: readonly NearGround[];
  /**
   * Where an ant that leaves for good walks to (M2-03): the waypoints farthest from the nest;
   * without them any waypoint.
   */
  readonly leave?: readonly number[];
  /** The garden's plants, by their index in the blueprint. */
  readonly plants: readonly PlantPlaces[];
  /** Where the waste goes; null without one (the measurement scene, older tests). */
  readonly midden?: MiddenPlaces | null;
  /** The ring around the entrance where the diggers drop their pellets (M3-01). */
  readonly mound?: readonly number[];
  /** The same round the second entrance (M8-04); empty until it is dug. */
  readonly secondMound?: readonly number[];
  /**
   * The brood chambers' floors by Zone.id, null for the other zones (M2-02); without them
   * (the measurement scene, older tests) nobody nurses.
   */
  readonly brood?: readonly (BroodPlaces | null)[];
  /**
   * The other chambers' floors by Zone.id, null for the brood chambers (MS-07b): where young
   * rescued into a chamber of another purpose are put down. Only the carrying uses them.
   */
  readonly rescue?: readonly (BroodPlaces | null)[];
  /**
   * Every chamber's floor by Zone.id (M4-02b): where the workers with nothing to do gather in
   * the chamber the colony winters in. Without it they winter wherever they wander.
   */
  readonly chambers?: readonly (readonly number[] | null)[];
  /** The 20 m forest (M7-02c2); without it the scouts keep to their ring round the nest. */
  readonly far?: FarPlaces | null;
}

/** The garden's cells near a point (the surface navigation grid). */
export interface SurfaceCells {
  readonly cellMm: number;
  nearestWalkable(x: number, z: number, radius: number): number;
  /** A cell's centre on the ground (mm) into `out` at `offset`, then its up direction. */
  anchor(cell: number, out: Float32Array, offset: number): void;
}
