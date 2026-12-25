import type { SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import type { SproutKind } from '@view3d/scene/undergrowthYear';
import type { LeafCard } from './PlantMesh';

/**
 * What the undergrowth's things are drawn on: the picture's mesh (`PlantMesh`), or the solid
 * shapes the player's ant climbs and walks round (`SolidMesh`, M9-07).
 */
export interface PlantDraw {
  /** The plant being drawn needs only rough shapes (the low tier, ADR-0151); never a solid one. */
  readonly coarse?: boolean;
  plant(kind: SproutKind, seed: number, footMm: number, bend: number): void;
  surface(points: readonly number[], triangles: readonly number[], slot: SurfaceName): void;
  leaf(card: LeafCard): void;
  /** An upright stalk of `radius` stands at (x, z), its foot at height `y`. */
  stem(x: number, y: number, z: number, radius: number): void;
}
