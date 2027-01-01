import { depthToY, type NestBlueprint } from '../soil/NestBlueprint';

/** Append only: saves and state hashes go by the names and their places. */
export const CHAMBER_PURPOSES = [
  ...(['brood', 'store', 'wintering', 'treasury', 'rest'] as const),
  ...(['queen', 'waste'] as const),
] as const;
/**
 * What the colony keeps in a chamber the player marks (docs/ARCHITECTURE.md "Irányítás és
 * fejlődés"); the treasury (M5-05a) keeps the forest's rare materials, opened by an upgrade;
 * the rest chamber (M8-23) is for the workers, packed along its walls; the queen stays in hers,
 * and the waste lies in its own, away from the food (M8-24).
 */
export type ChamberPurpose = (typeof CHAMBER_PURPOSES)[number];
/**
 * What a zone is for: a marked chamber's purpose, or the queen's founding chamber of a nest
 * started in fresh soil (M3-04, ADR-0077), where the young and the stores lie together.
 */
export type ZonePurpose = ChamberPurpose | 'founding';

export const STORE_KEEPS = ['mixed', 'sugar', 'protein'] as const;
/** What the player has a store chamber keep (M8-25b): both foods, or only one of them. */
export type StoreKeeps = (typeof STORE_KEEPS)[number];
/** The foods that take up room in the store chambers; water is not kept there. */
export type StoredFood = 'sugar' | 'protein';
/** mg of each food a chamber has too much of, until the ants have carried it out. */
export type LeavingFood = Record<StoredFood, number>;

/** A chamber with a purpose, in nest grid coordinates (voxels; y grows upwards). */
export interface Zone {
  /** Index in the nest's zone list. */
  readonly id: number;
  readonly purpose: ZonePurpose;
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  /** What a store chamber keeps, where the player chose (M8-25b); absent: both foods. */
  readonly keeps?: StoreKeeps;
  /** What is still to be carried out of it since; absent when nothing is. */
  readonly leaving?: LeavingFood;
  /** What it is being made into (M8-23): until it is empty it is neither. */
  readonly turning?: ChamberPurpose;
}

/** A chamber's place and size in the nest, in voxels. */
export type ChamberShape = Pick<Zone, 'x' | 'y' | 'radiusX' | 'radiusY'>;

/**
 * The starting nest's zones: its chambers that have a purpose, in blueprint order. They come
 * from the blueprint until the colony digs its own (M3-02).
 */
export function nestZones(blueprint: NestBlueprint): readonly Zone[] {
  const zones: Zone[] = [];
  for (const chamber of blueprint.chambers) {
    if (chamber.purpose === null) continue;
    zones.push({
      id: zones.length,
      purpose: chamber.purpose,
      x: chamber.centre[0],
      y: depthToY(blueprint, chamber.centre[1]),
      radiusX: chamber.radii[0],
      radiusY: chamber.radii[1],
    });
  }
  return zones;
}

/** The starting nest's chambers without a purpose: the ants only walk about in them. */
export function hollowChambers(blueprint: NestBlueprint): readonly ChamberShape[] {
  return blueprint.chambers
    .filter(({ purpose }) => purpose === null)
    .map(({ centre, radii }) => ({
      x: centre[0],
      y: depthToY(blueprint, centre[1]),
      radiusX: radii[0],
      radiusY: radii[1],
    }));
}

/**
 * The zone around grid point (x, y), or null: inside its ellipse, widened by `margin` voxels
 * so an ant on the chamber's floor or wall counts as in it.
 */
export function zoneAt(zones: readonly Zone[], x: number, y: number, margin = 1.5): Zone | null {
  for (const zone of zones) {
    const dx = (x - zone.x) / (zone.radiusX + margin);
    const dy = (y - zone.y) / (zone.radiusY + margin);
    if (dx * dx + dy * dy <= 1) return zone;
  }
  return null;
}

/** The voxels' size and how deep the chambers reach back, for their room (M3-02c). */
export interface ZoneScale {
  readonly voxelMm: number;
  readonly depthVoxels: number;
}

/** A chamber's room (mm³): its ellipse's voxels on the cut face, back to the chambers' depth. */
export function chamberMm3(zone: ChamberShape, scale: ZoneScale): number {
  const face = Math.PI * (zone.radiusX + 0.5) * (zone.radiusY + 0.5);
  return face * scale.depthVoxels * scale.voxelMm ** 3;
}

/** The first zone kept for `purpose`, or null. */
export function zoneFor(zones: readonly Zone[], purpose: ChamberPurpose): Zone | null {
  return zones.find((z) => z.purpose === purpose) ?? null;
}

/** Whether `zone` serves `purpose` now: not while it is being made into something else. */
export function serves(zone: Zone, purpose: ChamberPurpose): boolean {
  return zone.purpose === purpose && zone.turning === undefined;
}

/** Whether the young are kept in `zone`: a brood chamber, or the founding one (M3-04). */
export function keepsBrood(zone: Zone): boolean {
  return serves(zone, 'brood') || zone.purpose === 'founding';
}

/**
 * Whether food lies in `zone`: a store chamber, or the founding one (M3-04). One being made into
 * something else still holds what is to be carried out, but takes no more (`takesStores`).
 */
export function keepsStores(zone: Zone): boolean {
  return zone.purpose === 'store' || zone.purpose === 'founding';
}

/** Whether the ants carry food into `zone`. */
export function takesStores(zone: Zone): boolean {
  return keepsStores(zone) && zone.turning === undefined;
}

/** Whether `zone` is all `food`'s by now: nothing else is left in it (M8-25b). */
export function isWhole(zone: Zone, food: StoredFood): boolean {
  return zone.keeps === food && !zone.leaving;
}

/** The first zone the young are kept in, or null. */
export function broodZone(zones: readonly Zone[]): Zone | null {
  return zones.find(keepsBrood) ?? null;
}

/** Whether the colony can winter in `zone`: not among its treasures, nor its waste. */
export function livable(zone: Zone): boolean {
  return zone.purpose !== 'treasury' && zone.purpose !== 'waste';
}
