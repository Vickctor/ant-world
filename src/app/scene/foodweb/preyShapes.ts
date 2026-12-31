import type { BufferGeometry } from '@view3d/gfx/three';
import { CritterMesh } from '../forest/life/critterShapes';
import { tube } from '../forest/life/groundShapes';
import type { Vec3 } from '../forest/undergrowth/meshMath';

const LEAF: Vec3 = [0.2, 0.36, 0.05];
const SEAM: Vec3 = [0.11, 0.22, 0.03];
const STRIPE: Vec3 = [0.55, 0.55, 0.22];
const HEAD: Vec3 = [0.16, 0.1, 0.04];

/** A looper, 24 mm long, bent as it hangs from a beak, across +x. */
export function caterpillarShape(): BufferGeometry {
  const mesh = new CritterMesh();
  tube(mesh, {
    ...{ longMm: 24, rings: 26 },
    thick: (t) => 1.5 * Math.min(1, Math.sqrt(t * 10), Math.sqrt((1 - t) * 10)) + 0.05,
    bend: (t) => 4.2 * Math.sin(t * Math.PI),
    colour: (ring, t) => {
      if (t > 0.93) return HEAD;
      return ring % 4 === 0 ? SEAM : ring % 4 === 2 ? STRIPE : LEAF;
    },
    step: (t) => (t - 0.5) * 3,
  });
  return mesh.build();
}
