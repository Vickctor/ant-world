import type { BufferGeometry } from '@view3d/gfx/three';
import { CritterMesh } from '../life/critterShapes';
import type { Vec3 } from '../undergrowth/meshMath';

const WHITE: Vec3 = [1, 1, 1];
const VEIN: Vec3 = [0.62, 0.56, 0.45];
const NUT: Vec3 = [0.3, 0.17, 0.05];
const NUT_TIP: Vec3 = [0.12, 0.07, 0.03];
const CUP: Vec3 = [0.2, 0.15, 0.09];
const FLUFF: Vec3 = [0.85, 0.85, 0.82];
const HUSK: Vec3 = [0.2, 0.13, 0.07];
/** The leaf: half its length and its breadth (mm), and its points along. */
const LEAF = { halfMm: 15, broadMm: 9, along: 10 } as const;
const HAIRS = 14;

/** A leaf of a tree, 30 mm: its halves fold up about its midrib as wings do; tinted. */
export function fallingLeafShape(): BufferGeometry {
  const mesh = new CritterMesh();
  for (const side of [-1, 1] as const) {
    const points: number[] = [];
    const triangles: number[] = [];
    for (let k = 0; k <= LEAF.along; k++) {
      const t = k / LEAF.along;
      const x = (t * 2 - 1) * LEAF.halfMm;
      const lobes = 0.86 + 0.14 * Math.cos(t * Math.PI * 8);
      const out = LEAF.broadMm * Math.sin(Math.PI * t) ** 0.8 * lobes;
      const curl = 1.6 * Math.sin(t * 5);
      points.push(x, 1.8 + curl, 0, x, 1.8 + curl + 0.12 * out, side * out);
      if (k > 0) triangles.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1);
    }
    mesh.add(points, triangles, (_x, _y, z) => (Math.abs(z) < 0.1 ? VEIN : WHITE), side);
  }
  mesh.rod([-LEAF.halfMm, 1.8, 0], [-LEAF.halfMm - 7, 1, 0.8], 0.35, NUT_TIP);
  return mesh.build();
}

/** An acorn on its side, 24 mm, still in its cup. */
export function acornShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([1, 6, 0], [11, 6, 6], (x) => (x > 10.6 ? NUT_TIP : NUT));
  mesh.ball([-6, 6, 0], [6, 7, 7], (x, y, z) =>
    Math.sin(x * 2.2) * Math.sin(Math.atan2(y - 6, z) * 9) > 0 ? CUP : NUT_TIP,
  );
  mesh.rod([-11, 6, 0], [-15, 7.5, 0], 0.7, NUT_TIP);
  return mesh.build();
}

/** A dandelion's seed under its white tuft, 13 mm high. */
export function fluffShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.rod([0, 0, 0], [0, 2.6, 0], 0.32, HUSK);
  mesh.rod([0, 2.6, 0], [0, 9, 0], 0.07, FLUFF);
  for (let k = 0; k < HAIRS; k++) {
    const a = (k / HAIRS) * Math.PI * 2;
    const up = k % 2 === 0 ? 11.6 : 13;
    mesh.rod([0, 9, 0], [Math.cos(a) * 4.6, up, Math.sin(a) * 4.6], 0.055, FLUFF);
  }
  return mesh.build();
}
