import type { BufferGeometry } from '@view3d/gfx/three';
import { CritterMesh } from '../forest/life/critterShapes';
import type { Vec3 } from '../forest/undergrowth/meshMath';

const HEAD: Vec3 = [0.075, 0.042, 0.02];
const JAW: Vec3 = [0.035, 0.014, 0.006];
const BACK: Vec3 = [0.11, 0.073, 0.04];

/**
 * What shows of an antlion's larva in the sand at the bottom of its pit (MV-04): the flat head and
 * the long, toothed, curved jaws, open towards +x; its back shows a little behind them.
 */
export function antlionShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-1.9, -0.75, 0], [1.7, 0.8, 1.3], BACK);
  mesh.ball([0, 0.2, 0], [1.2, 0.55, 1], HEAD);
  for (const side of [-1, 1]) {
    const curve: Vec3[] = [
      [0.9, 0.35, side * 0.6],
      [2, 0.6, side * 1.35],
      [3.2, 0.9, side * 1.25],
      [4, 1.1, side * 0.5],
    ];
    curve.slice(1).forEach((to, k) => {
      mesh.rod(curve[k] as Vec3, to, 0.26 - k * 0.06, JAW);
    });
    // The teeth that hold the ant.
    mesh.rod([2, 0.6, side * 1.35], [2.3, 0.65, side * 0.7], 0.12, JAW);
    mesh.rod([3, 0.85, side * 1.3], [3, 0.9, side * 0.7], 0.1, JAW);
  }
  return mesh.build();
}
