import type { ChamberPurpose } from '@domain/world/Zone';

/** A place of the slice the player marked to dig (M3-01), in grid voxels: x across, y up. */
export interface DigMarkInfo {
  readonly id: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** A chamber's purpose (M3-02, the ellipse in the rectangle); null for a plain rectangle. */
  readonly purpose: ChamberPurpose | null;
  /** The upgrade it is dug for (M3-02b): the player cannot take it away; null for a mark. */
  readonly upgrade: 'sunChamber' | null;
  /** The second way out's shaft (M8-04). */
  readonly entrance: boolean;
  /** Its voxels still to dig, and all of them, over the chambers' depth. */
  readonly leftVoxels: number;
  readonly totalVoxels: number;
}

/** The player's marked digging (M3-01): the marks in the order they are dug, and the mound. */
export interface DiggingInfo {
  /** Changes with every mark, and with every voxel dug. */
  readonly version: number;
  readonly marks: readonly DigMarkInfo[];
  /** The soil carried out to the entrance (mm³), and how many pellets that was. */
  readonly moundMm3: number;
  readonly pellets: number;
}
