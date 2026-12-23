import type { GroundObstacle } from '../world/SurfaceNav';

/** The solid things lying on the ground (M9-07): stones, twigs, roots, bark, fallen leaves. */
export interface SolidThings {
  /** How high the highest of them reaches at (x, z) (mm); −∞ where there is none. */
  topAt(x: number, z: number): number;
  /** The thin stalks, which she walks round. */
  readonly stems: readonly GroundObstacle[];
}
