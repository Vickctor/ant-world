import type { BufferGeometry } from '@view3d/gfx/three';
import type { Vec3 } from '../undergrowth/meshMath';
import { CritterMesh } from './critterShapes';

const DARK: Vec3 = [0.014, 0.012, 0.011];
const GOLD: Vec3 = [0.72, 0.36, 0.035];
const TAIL: Vec3 = [0.74, 0.7, 0.6];
const HONEY: Vec3 = [0.34, 0.17, 0.045];
const DOWN: Vec3 = [0.3, 0.2, 0.1];
const CLEAR: Vec3 = [0.36, 0.4, 0.42];
const VEIN: Vec3 = [0.2, 0.2, 0.2];
const EYE: Vec3 = [0.16, 0.05, 0.03];
const DARTER: Vec3 = [0.55, 0.06, 0.02];
const WINGLET_SIDES = 12;

/** A clear wing: a flat oval from the body out, `long` to the side and `broad` ahead (mm). */
export function clearWing(
  mesh: CritterMesh,
  side: -1 | 1,
  { x, y, long, broad, back }: Readonly<Record<'x' | 'y' | 'long' | 'broad' | 'back', number>>,
): void {
  const points: number[] = [x, y, side * 0.5];
  const triangles: number[] = [];
  for (let k = 0; k <= WINGLET_SIDES; k++) {
    const a = (k / WINGLET_SIDES) * Math.PI * 2;
    const out = 0.5 - 0.5 * Math.cos(a);
    points.push(x - back * out + Math.sin(a) * broad * (0.45 + 0.55 * out), y, side * long * out);
    if (k > 0) triangles.push(0, k, k + 1);
  }
  const rim = (px: number) => px > x - back * 0.5 + broad * 0.35;
  mesh.add(points, triangles, (px) => (rim(px) ? VEIN : CLEAR), side);
}

/** A buff-tailed bumblebee, 18 mm long: round and furred, two gold bands, a pale tail. */
export function bumblebeeShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-4.2, 5, 0], [5.6, 4.3, 4.5], (x) => {
    if (x < -7.6) return TAIL;
    return x > -3.4 && x < -1.2 ? GOLD : DARK;
  });
  mesh.ball([2.6, 5.4, 0], [3.9, 3.8, 3.9], (x) => (x > 3.6 ? GOLD : DARK));
  mesh.ball([6.8, 4.4, 0], [1.9, 2, 2.1], DARK);
  sixLegs(mesh, [4.6, 2.4, 0], 3.6);
  for (const side of [-1, 1] as const) {
    mesh.rod([8, 5.4, side * 0.7], [10.8, 5.8, side * 2.4], 0.2, DARK);
    clearWing(mesh, side, { x: 3, y: 8.4, long: 12.5, broad: 2.6, back: 4.5 });
    clearWing(mesh, side, { x: 0.8, y: 8.2, long: 8.5, broad: 2, back: 4.5 });
  }
  return mesh.build();
}

/** A honey bee, 13 mm long, its hind body banded brown and dark. */
export function beeShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-3.4, 3.4, 0], [4.3, 2.1, 2.2], (x) =>
    Math.sin((x + 8) * 3.1) > 0.15 ? HONEY : DARK,
  );
  mesh.ball([2, 3.9, 0], [2.4, 2.1, 2.1], DOWN);
  mesh.ball([4.9, 3.3, 0], [1.1, 1.4, 1.5], DARK);
  sixLegs(mesh, [3, 1.6, -0.2], 2.6);
  for (const side of [-1, 1] as const) {
    mesh.rod([5.7, 3.9, side * 0.4], [7.8, 4.4, side * 1.6], 0.13, DARK);
    clearWing(mesh, side, { x: 2.4, y: 5.6, long: 8.6, broad: 1.7, back: 3.4 });
    clearWing(mesh, side, { x: 1, y: 5.5, long: 6, broad: 1.3, back: 3.2 });
  }
  return mesh.build();
}

function sixLegs(mesh: CritterMesh, along: readonly number[], outMm: number): void {
  for (const side of [-1, 1]) {
    along.forEach((x, k) => {
      const knee: Vec3 = [x + 0.5 - k * 0.6, outMm * 0.8, side * outMm * 0.8];
      mesh.rod([x, outMm * 0.9, side * 0.8], knee, 0.3, DARK);
      mesh.rod(knee, [x + 0.8 - k * 1.2, 0, side * outMm], 0.2, DARK);
    });
  }
}

/** A common darter, 40 mm long: a thin red hind body and four long clear wings. */
export function dragonflyShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-14, 0, 0], [13.5, 1.05, 1.05], (x) =>
    Math.abs(Math.sin(x * 0.85)) < 0.16 ? DARK : DARTER,
  );
  mesh.ball([2.6, 0.2, 0], [4.4, 2.5, 2], DOWN);
  mesh.ball([7.6, 0.3, 0], [1.5, 1.6, 2.4], EYE);
  for (const side of [-1, 1] as const) {
    clearWing(mesh, side, { x: 3.6, y: 2.2, long: 29, broad: 3.2, back: -1.6 });
    clearWing(mesh, side, { x: -0.6, y: 2.1, long: 27.5, broad: 4.1, back: 2.4 });
  }
  return mesh.build();
}

/** A midge, 5 mm: thin body, hanging legs, two wings. */
export function midgeShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.rod([0.9, 0, 0], [-2.6, -0.4, 0], 0.36, DARK);
  mesh.rod([0.9, 0.2, 0], [1.9, -0.1, 0], 0.5, DARK);
  for (const side of [-1, 1] as const) {
    mesh.rod([0.6, 0, side * 0.3], [-0.6, -2.4, side * 1.6], 0.07, DARK);
    clearWing(mesh, side, { x: 0.6, y: 0.4, long: 3, broad: 0.6, back: 1.4 });
  }
  return mesh.build();
}

/** A firefly in the air, 9 mm: a soft dark beetle; its light is drawn by `GlowView`. */
export function fireflyShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([0, 0, 0], [4.2, 0.9, 1.4], (x) => (x < -2.6 ? TAIL : DARK));
  for (const side of [-1, 1] as const) {
    clearWing(mesh, side, { x: 1.6, y: 0.8, long: 6.5, broad: 1.5, back: 2 });
  }
  return mesh.build();
}
