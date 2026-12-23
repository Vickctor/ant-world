/** What a round mark on the ant's map stands for. */
export type LandmarkKind = 'stone' | 'wood' | 'bush' | 'plant' | 'water';

export interface Landmark {
  readonly kind: LandmarkKind;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** What stays where it is on the map of the player's ant (M9-07): it is asked for once. */
export interface AntMapPlaces {
  readonly landmarks: readonly Landmark[];
  readonly entrance: { readonly x: number; readonly z: number };
  readonly nest: AntMapNest;
}

/** The nest's slice as its map draws it: columns from the left, rows from the top. */
export interface AntMapNest {
  readonly columns: number;
  readonly rows: number;
  readonly voxelMm: number;
  /** The shaft's middle (mm from the left), at the top. */
  readonly exitMm: number;
  /** Grows with every change of the soil. */
  readonly version: number;
  isOpen(column: number, row: number): boolean;
}
