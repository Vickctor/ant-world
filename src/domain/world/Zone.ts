import { depthToY, type NestBlueprint } from '../soil/NestBlueprint';

export const CHAMBER_PURPOSES = ['brood', 'store', 'wintering'] as const;
/** What the colony keeps in a chamber (docs/ARCHITECTURE.md "Irányítás és fejlődés"). */
export type ChamberPurpose = (typeof CHAMBER_PURPOSES)[number];

/** A chamber with a purpose, in nest grid coordinates (voxels; y grows upwards). */
export interface Zone {
  /** Index in the nest's zone list. */
  readonly id: number;
  readonly purpose: ChamberPurpose;
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
}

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

/** The first zone kept for `purpose`, or null. */
export function zoneFor(zones: readonly Zone[], purpose: ChamberPurpose): Zone | null {
  return zones.find((z) => z.purpose === purpose) ?? null;
}
