import type { BufferGeometry } from '@view3d/gfx/three';
import { CritterMesh } from '../forest/life/critterShapes';
import { clearWing } from '../forest/life/flyerShapes';
import type { Vec3 } from '../forest/undergrowth/meshMath';

const BLACK: Vec3 = [0.012, 0.011, 0.012];
const RED: Vec3 = [0.62, 0.035, 0.015];

/** A seven-spot in the air (MV-04): its red wing cases up, the clear wings out under them. */
export function flyingLadybirdShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-0.3, 1.4, 0], [3, 1.1, 2], BLACK);
  mesh.ball([3, 1.4, 0], [1, 0.9, 1.4], BLACK);
  for (const side of [-1, 1] as const) {
    mesh.ball([0.6, 3.4, side * 3.1], [2.6, 1.9, 1.1], (x, y) =>
      Math.hypot(x - 0.4, y - 3.6) < 0.8 ? BLACK : RED,
    );
    clearWing(mesh, side, { x: 0.4, y: 2.2, long: 8.6, broad: 1.9, back: 3.6 });
  }
  return mesh.build();
}
