import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_WANDER } from '@content/balance/colony';
import { LABOR_BALANCE } from '@content/balance/labor';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Colony } from '../../colony/Colony';
import type { Rng } from '../../core/Rng';
import { SeededRng } from '../../core/SeededRng';
import { ANCHOR_FLOATS } from '../../nav/NavGraph';
import type { NavSpace } from '../../nav/NavSpace';
import type { NestDoors } from '../../nest/NestDoors';
import type { NestBlueprint } from '../../soil/NestBlueprint';
import { depthToY } from '../../soil/NestBlueprint';
import type { VoxelGrid } from '../../soil/VoxelGrid';
import type { GardenGround } from '../../world/GardenGround';
import type { SurfaceNav } from '../../world/SurfaceNav';
import { type ChamberPurpose, keepsBrood, serves, takesStores, type Zone } from '../../world/Zone';
import type { BroodPlaces, LaborPlaces, MiddenPlaces, PlantPlaces } from '../brain/LaborPlaces';

/** What the places are worked out from. */
export interface PlacesInput {
  readonly ground: GardenGround;
  readonly blueprint: NestBlueprint;
  readonly nest: VoxelGrid;
  readonly colony: Colony;
  readonly zones: readonly Zone[];
  readonly seed: number;
  readonly doors?: NestDoors | null;
}

/** The places that grow as the colony digs chambers (M3-02): mutable, shared with the ants. */
export interface GrowingPlaces {
  readonly home: number[];
  readonly store: number[];
  /** The rest chambers' floors (M8-23). */
  readonly rest: number[];
  /** The waste chambers' floors (M8-24). */
  readonly waste: number[];
  /** The store chambers' floors by Zone.id, null for the others (M3-02c). */
  readonly pantries: (readonly number[] | null)[];
  readonly brood: (BroodPlaces | null)[];
  readonly rescue: (BroodPlaces | null)[];
  /** Every chamber's floor by Zone.id (M4-02b). */
  readonly chambers: (readonly number[] | null)[];
}

/**
 * Where the colony's ants go: chamber floors, the store chamber, the queen's, the garden, the
 * plants' aphids, the midden, the young's piles in the brood chambers (M2-02), and the ring
 * by the entrance where the diggers drop their pellets (M3-01).
 */
export function colonyPlaces(
  input: PlacesInput,
  nest: NavSpace,
  surface: SurfaceNav,
  plants: readonly PlantPlaces[],
): LaborPlaces & GrowingPlaces {
  const { nest: grid, colony, zones } = input;
  const home = homeSpots(input, nest);
  const spotsOf = (zone: Zone | null | undefined) => (zone ? zoneSpots(nest, grid, zone) : home);
  const floorsFor = (purpose: ChamberPurpose) =>
    zones.flatMap((zone) => (serves(zone, purpose) ? zoneSpots(nest, grid, zone) : []));
  const queen = colony.queen;
  const { x: ex, z: ez } = input.ground.blueprint.entrance;
  // From the seed alone, not the game's streams: the same garden every time it loads.
  const { scout } = LABOR_BALANCE;
  const rng = new SeededRng(input.seed);
  const { waypoints, waypointRingMm: ring, nearMm, nearWaypoints } = scout;
  const patrol = ringGoals(surface, ex, ez, rng.fork('patrol'), waypoints, ring);
  const nearRing = [ring[0], nearMm] as const;
  const near = ringGoals(surface, ex, ez, rng.fork('near'), nearWaypoints, nearRing);
  // Wider scouting's grounds (M5-04), each from its own stream.
  const wider = UPGRADE_BALANCE.upgrades.widerScouting.searchMm.map((radiusMm, k) => {
    const goals = ringGoals(surface, ex, ez, rng.fork(`near${k + 1}`), nearWaypoints, [
      ring[0],
      radiusMm,
    ]);
    return { x: ex, z: ez, radiusMm, cells: goals };
  });
  return {
    home,
    store: storeSpots(nest, grid, zones, home),
    rest: floorsFor('rest'),
    waste: floorsFor('waste'),
    pantries: zones.map((zone) => (takesStores(zone) ? zoneSpots(nest, grid, zone) : null)),
    queen: spotsOf(queen ? zones.find((z) => z.id === queen.chamber) : null),
    patrol,
    near: { x: ex, z: ez, radiusMm: nearMm, cells: near },
    wider,
    leave: farthest(surface, patrol, ex, ez),
    plants,
    midden: middenPlaces(input.ground.blueprint.midden, surface),
    mound: ringCells(surface, ex, ez, LABOR_BALANCE.dig.ringMm),
    secondMound: secondRing(input.doors, surface),
    brood: zones.map((zone) => (keepsBrood(zone) ? broodPlaces(nest, grid, zone) : null)),
    // The young may be rescued into a chamber of another purpose (MS-07b).
    rescue: zones.map((zone) => (keepsBrood(zone) ? null : broodPlaces(nest, grid, zone))),
    chambers: zones.map((zone) => zoneSpots(nest, grid, zone)),
  };
}

/**
 * Every chamber's floor, where the workers with nothing to do rest: the starting nest's, then
 * the ones the colony dug before the game was saved, as `ZoneGrowth` adds them in play.
 */
function homeSpots({ blueprint, nest: grid, zones }: PlacesInput, nest: NavSpace): number[] {
  const home: number[] = [];
  for (const { centre, radii } of blueprint.chambers) {
    const chamber = { y: depthToY(blueprint, centre[1]), radiusY: radii[1] };
    home.push(...chamberSpots(nest, grid, chamber, centre[0], radii[0]));
  }
  for (const zone of zones) {
    // A starting chamber's zone has the same floor: it is there already.
    for (const cell of zoneSpots(nest, grid, zone)) if (!home.includes(cell)) home.push(cell);
  }
  return home;
}

/** The ring round the second entrance: filled in when it is dug (M8-04). */
function secondRing(doors: PlacesInput['doors'], surface: SurfaceNav): number[] {
  const cells: number[] = [];
  doors?.follow(({ x, z }) => {
    cells.push(...ringCells(surface, x, z, LABOR_BALANCE.dig.ringMm));
  });
  return cells;
}

/** Every store chamber's floor (M3-02: the dug ones too); without one, the chambers'. */
function storeSpots(nest: NavSpace, grid: VoxelGrid, zones: readonly Zone[], home: number[]) {
  const spots: number[] = [];
  for (const zone of zones) {
    if (takesStores(zone)) spots.push(...zoneSpots(nest, grid, zone));
  }
  return spots.length > 0 ? spots : [...home];
}

/** A zone's floor cells across its middle. */
export function zoneSpots(nest: NavSpace, grid: VoxelGrid, zone: Zone): number[] {
  return chamberSpots(nest, grid, zone, zone.x, zone.radiusX);
}

/**
 * A brood chamber's floor by each stage's pile (M2-02): the cells across the pile's middle
 * (`BROOD_BALANCE.pileAt`), where the nurses feed, pick up and put down the young.
 */
export function broodPlaces(nest: NavSpace, grid: VoxelGrid, zone: Zone): BroodPlaces {
  const { pileAt } = BROOD_BALANCE;
  const pile = (at: number) => {
    const spots: number[] = [];
    const middle = zone.x + at * zone.radiusX;
    for (const dx of BROOD_PILE_CELLS) {
      for (const cell of chamberSpots(nest, grid, zone, middle + dx, 0)) {
        if (!spots.includes(cell)) spots.push(cell);
      }
    }
    // Dug away under the pile (M3-02c): anywhere else on the chamber's floor.
    return spots.length > 0 ? spots : zoneSpots(nest, grid, zone);
  };
  return { cells: { egg: pile(pileAt.egg), larva: pile(pileAt.larva), pupa: pile(pileAt.pupa) } };
}

/** A chamber's floor lies at most this far under its ellipse (voxels). */
const FLOOR_SLACK = 2;

/** Voxels either side of a pile's middle the nurses stand at. */
const BROOD_PILE_CELLS = [-1, 0, 1] as const;

/** The garden cells on the midden (M1-10): every walkable cell whose centre lies on it. */
function middenPlaces(
  midden: { readonly x: number; readonly z: number; readonly radiusMm: number },
  surface: SurfaceNav,
): MiddenPlaces {
  const cells: number[] = [];
  const step = surface.cellMm;
  const anchor = new Float32Array(ANCHOR_FLOATS);
  const reach = Math.ceil(midden.radiusMm / step);
  for (let dz = -reach; dz <= reach; dz++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const cell = surface.nearestWalkable(midden.x + dx * step, midden.z + dz * step, 0);
      if (cell < 0 || cells.includes(cell)) continue;
      surface.anchor(cell, anchor, 0);
      const x = (anchor[0] ?? 0) - midden.x;
      const z = (anchor[2] ?? 0) - midden.z;
      if (Math.hypot(x, z) <= midden.radiusMm) cells.push(cell);
    }
  }
  if (cells.length === 0) {
    const centre = surface.nearestWalkable(midden.x, midden.z, 3);
    if (centre >= 0) cells.push(centre);
  }
  return { x: midden.x, z: midden.z, cells };
}

/**
 * Floor cells across a chamber from `x`, `rx` to both sides, nearest the cut face first. Where a
 * way was dug through the floor there is none: its bottom is not the chamber's.
 */
function chamberSpots(
  nest: NavSpace,
  grid: VoxelGrid,
  chamber: Pick<Zone, 'y' | 'radiusY'>,
  x: number,
  rx: number,
): number[] {
  const lowest = chamber.y - chamber.radiusY - FLOOR_SLACK;
  const spots: number[] = [];
  for (const fraction of COLONY_WANDER.chamberSpots) {
    const sx = Math.round(x + fraction * rx);
    for (let z = grid.sz - 1; z >= 0; z--) {
      const cell = nest.floorBelow(sx, Math.round(chamber.y), z);
      if (cell >= 0 && Math.floor(cell / grid.sx) % grid.sy >= lowest) {
        if (!spots.includes(cell)) spots.push(cell);
        break;
      }
    }
  }
  return spots;
}

/** Every walkable garden cell whose centre lies in the ring `[inner, outer]` mm round (x, z). */
function ringCells(
  surface: SurfaceNav,
  x: number,
  z: number,
  [inner, outer]: readonly [number, number],
): number[] {
  const cells: number[] = [];
  const step = surface.cellMm;
  const anchor = new Float32Array(ANCHOR_FLOATS);
  const reach = Math.ceil(outer / step);
  for (let dz = -reach; dz <= reach; dz++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const cell = surface.nearestWalkable(x + dx * step, z + dz * step, 0);
      if (cell < 0 || cells.includes(cell)) continue;
      surface.anchor(cell, anchor, 0);
      const r = Math.hypot((anchor[0] ?? 0) - x, (anchor[2] ?? 0) - z);
      if (r >= inner && r <= outer) cells.push(cell);
    }
  }
  return cells;
}

/** Free garden cells in a ring around the entrance (mm). */
function ringGoals(
  surface: SurfaceNav,
  ex: number,
  ez: number,
  rng: Rng,
  waypoints: number,
  [inner, outer]: readonly [number, number],
): number[] {
  const goals: number[] = [];
  for (let tries = 0; goals.length < waypoints && tries < 1_000; tries++) {
    const angle = rng.float() * Math.PI * 2;
    // Even over the ring's area, not crowded towards the middle.
    const radius = Math.sqrt(inner * inner + (outer * outer - inner * inner) * rng.float());
    const cell = surface.nearestWalkable(
      ex + Math.cos(angle) * radius,
      ez + Math.sin(angle) * radius,
      2,
    );
    if (cell >= 0 && !goals.includes(cell)) goals.push(cell);
  }
  return goals;
}

/**
 * The waypoints farthest from the entrance (M2-03): where an ant that leaves for good walks
 * to. The far share of them, by `LABOR_BALANCE.leave`.
 */
function farthest(surface: SurfaceNav, cells: readonly number[], ex: number, ez: number): number[] {
  const anchor = new Float32Array(ANCHOR_FLOATS);
  const away = (cell: number) => {
    surface.anchor(cell, anchor, 0);
    return Math.hypot((anchor[0] ?? 0) - ex, (anchor[2] ?? 0) - ez);
  };
  const sorted = [...cells].sort((a, b) => away(b) - away(a) || a - b);
  return sorted.slice(0, Math.max(1, Math.round(sorted.length * LABOR_BALANCE.leave.farShare)));
}
