import type { GroundObstacle } from '@domain/world/SurfaceNav';
import type { SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import type { SproutKind } from '@view3d/scene/undergrowthYear';
import type { PlantDraw } from '../scene/forest/undergrowth/PlantDraw';

/** What the solid things are made of (M9-08): she feels and bites each in its own way. */
export const SOLID_KINDS = ['stone', 'wood', 'moss', 'leaf'] as const;
export type SolidKind = (typeof SOLID_KINDS)[number];

function kindOf(slot: SurfaceName): SolidKind {
  if (slot.startsWith('stone')) return 'stone';
  return slot.startsWith('moss') ? 'moss' : 'wood';
}

/** A stalk whose foot is higher than this over the ground (mm) grows out of another one. */
const FOOT_MM = 2;

/**
 * Collects what is solid of the things on the ground (M9-07): the surfaces of those the wind does
 * not bend (stones, twigs, roots, bark, moss), and where the stalks of the others stand.
 */
export class SolidMesh implements PlantDraw {
  readonly points: number[] = [];
  readonly triangles: number[] = [];
  /** What each triangle's thing is made of, an index into `SOLID_KINDS`. */
  readonly kinds: number[] = [];
  readonly stems: GroundObstacle[] = [];
  readonly #heightAt: (x: number, z: number) => number;
  #solid = false;

  constructor(heightAt: (x: number, z: number) => number) {
    this.#heightAt = heightAt;
  }

  plant(kind: SproutKind, _seed: number, _footMm: number, bend: number): void {
    this.#solid = kind === 'always' && bend === 0;
  }

  surface(points: readonly number[], triangles: readonly number[], slot: SurfaceName): void {
    if (this.#solid) this.add(points, triangles, kindOf(slot));
  }

  leaf(): void {}

  stem(x: number, y: number, z: number, radius: number): void {
    if (y < this.#heightAt(x, z) + FOOT_MM) this.stems.push({ x, z, radius });
  }

  add(points: readonly number[], triangles: readonly number[], kind: SolidKind): void {
    const first = this.points.length / 3;
    for (const value of points) this.points.push(value);
    for (const corner of triangles) this.triangles.push(first + corner);
    const code = SOLID_KINDS.indexOf(kind);
    for (let k = 0; k < triangles.length; k += 3) this.kinds.push(code);
  }
}
