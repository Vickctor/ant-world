import type { WaterMaterial } from '../gfx/materials/WaterMaterial';
import { CircleGeometry, Group, Mesh } from '../gfx/three';

/** A pool's surface: a level disc; the ground coming up through it draws the shore. */
export interface PoolSurface {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly levelMm: number;
}

const SIDES = 48;
/** Drawn after the ground and before the falling rain. */
const RENDER_ORDER = 2;

/** The garden's standing water (M9-01e), of the rain drops' own water (`WeatherView.water`). */
export class PoolView {
  readonly object = new Group();

  constructor(pools: readonly PoolSurface[], water: WaterMaterial) {
    this.object.name = 'Pools';
    for (const { x, z, radiusMm, levelMm } of pools) {
      const mesh = new Mesh(new CircleGeometry(radiusMm, SIDES).rotateX(-Math.PI / 2), water);
      mesh.position.set(x, levelMm, z);
      mesh.renderOrder = RENDER_ORDER;
      mesh.receiveShadow = true;
      this.object.add(mesh);
    }
  }

  dispose(): void {
    for (const child of this.object.children) (child as Mesh).geometry.dispose();
  }
}
