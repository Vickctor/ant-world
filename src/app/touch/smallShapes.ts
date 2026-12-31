import type { BufferGeometry } from '@view3d/gfx/three';
import { buildGrain } from '@view3d/shapes/grain';
import { CritterMesh } from '../scene/forest/life/critterShapes';
import { sphere, type Vec3 } from '../scene/forest/undergrowth/meshMath';
import { BALL_MM, WAYS } from './Crawlers';

const WHITE: Vec3 = [1, 1, 1];
const LEG: Vec3 = [0.16, 0.14, 0.13];
const PLATE: Vec3 = [0.14, 0.15, 0.17];
const PLATE_EDGE: Vec3 = [0.26, 0.26, 0.26];
const SEAM: Vec3 = [0.03, 0.03, 0.035];
const VELVET: Vec3 = [0.36, 0.014, 0.008];
const SPRINGTAIL: Vec3 = [0.2, 0.19, 0.3];
/** Tinted by the instance: `CritterMesh` tints what is on a wing, and none of these flap. */
const TINTED = 1;

/** A ball 1 mm across with its surface moved by `shape`. */
function moulded(level: number, shape: (x: number, y: number, z: number) => Vec3): BufferGeometry {
  const mesh = new CritterMesh();
  const { points, triangles } = sphere(level);
  const out: number[] = [];
  for (let k = 0; k < points.length; k += 3) {
    out.push(...shape(points[k] ?? 0, points[k + 1] ?? 0, points[k + 2] ?? 0));
  }
  mesh.add(out, triangles, () => WHITE, TINTED);
  return mesh.build();
}

/** A grain with pits and edges (`buildGrain`), darker in its hollows. */
function grain(seed: number, rough: number): BufferGeometry {
  const mesh = new CritterMesh();
  const source = buildGrain(seed, 3, rough);
  const position = source.getAttribute('position');
  const points: number[] = [];
  for (let k = 0; k < position.count; k++) {
    points.push(position.getX(k), position.getY(k), position.getZ(k));
  }
  const { index } = source;
  const triangles = Array.from({ length: index?.count ?? position.count }, (_, k) =>
    index ? index.getX(k) : k,
  );
  source.dispose();
  mesh.add(
    points,
    triangles,
    (x, y, z) => {
      const speck = Math.sin(41 * x + 17 * y) * Math.sin(37 * z - 23 * y);
      const light = 0.55 + 0.9 * Math.hypot(x, y, z) + 0.16 * speck;
      return [light, light, light];
    },
    TINTED,
  );
  return mesh.build();
}

export const grainShape = (): BufferGeometry => grain(5, 0.15);
export const clodShape = (): BufferGeometry => grain(9, 1);

/** A splinter of wood or a seed's husk: long, thin at its ends. */
export const chipShape = (): BufferGeometry =>
  moulded(3, (x, y, z) => [x * 0.5, y * 0.12 + 0.05 * x * x, z * 0.19 * (1 - 0.3 * x)]);

/** A petal or a piece of a leaf, its edge torn and turned up. */
export const flakeShape = (): BufferGeometry =>
  moulded(3, (x, y, z) => {
    const torn = 1 + 0.12 * Math.sin(7 * Math.atan2(z, x));
    return [x * 0.5 * torn, y * 0.025 + 0.16 * (x * x + z * z), z * 0.36 * torn];
  });

/** A drop of dew, a little flat. */
export const dropShape = (): BufferGeometry =>
  moulded(4, (x, y, z) => [x * 0.5, y * (y < 0 ? 0.32 : 0.42), z * 0.5]);

/** The legs step every other one in turn, the two sides against each other. */
const turnOf = (k: number, side: number, stepMm: number): number =>
  (k % 2 === 0 ? 1 : -1) * side * stepMm;

/** A springtail about 2 mm long, its fork folded under it. */
export function springtailShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-0.15, 0.42, 0], [0.75, 0.3, 0.3], SPRINGTAIL);
  mesh.ball([0.68, 0.48, 0], [0.26, 0.22, 0.24], SPRINGTAIL);
  mesh.rod([-0.7, 0.3, 0], [0.05, 0.08, 0], 0.05, LEG);
  for (const side of [-1, 1]) {
    mesh.rod([0.8, 0.6, side * 0.1], [1.35, 0.85, side * 0.35], 0.04, SPRINGTAIL);
    [0.4, 0.15, -0.1].forEach((x, k) => {
      const step = turnOf(k, side, WAYS.springtail.stepMm);
      mesh.rod([x, 0.35, side * 0.2], [x + 0.08, 0, side * 0.55], 0.035, LEG, [0, step]);
    });
  }
  return mesh.build();
}

/** The plates of a woodlouse, across `t` (0 … 1 from its tail to its head). */
function plated(t: number, edge: number): Vec3 {
  const at = (t * 9) % 1;
  if (at < 0.12) return SEAM;
  return edge > 0.82 ? PLATE_EDGE : PLATE;
}

/** A pill woodlouse, about 9 mm long; `level`: how finely its back is cut up (`sphere`). */
export function woodlouseShape(level = 6): BufferGeometry {
  const mesh = new CritterMesh();
  const { points, triangles } = sphere(level);
  const back = points.map((v, k) => {
    if (k % 3 === 0) return v * 4.6;
    return k % 3 === 1 ? 0.7 + Math.max(0, v) * 2.1 : v * 2.4;
  });
  mesh.add(back, triangles, (x, _y, z) => plated((x + 4.6) / 9.2, Math.abs(z) / 2.4));
  for (const side of [-1, 1]) {
    mesh.rod([4, 1.1, side * 0.7], [5.6, 1.3, side * 2], 0.16, LEG);
    mesh.rod([5.6, 1.3, side * 2], [6.9, 0.5, side * 1.8], 0.11, LEG);
    mesh.ball([4.1, 1.4, side * 1.1], [0.25, 0.25, 0.25], SEAM);
    for (let k = 0; k < 7; k++) {
      const x = 3 - k * 0.95;
      const step = turnOf(k, side, WAYS.woodlouse.stepMm);
      mesh.rod([x, 0.8, side * 1.7], [x + 0.1, 0, side * 2.8], 0.12, LEG, [0, step]);
    }
  }
  return mesh.build();
}

/** …rolled up: nothing but plates. */
export function woodlouseBallShape(): BufferGeometry {
  const mesh = new CritterMesh();
  const { points, triangles } = sphere(6);
  const ball = points.map((v, k) => (k % 3 === 1 ? BALL_MM : 0) + v * BALL_MM);
  mesh.add(ball, triangles, (x, y, z) => {
    const round = (Math.atan2(y - BALL_MM, x) / Math.PI + 1) / 2;
    return plated(round, Math.abs(z) / BALL_MM);
  });
  return mesh.build();
}

/** Where a mite's legs grow, and how far ahead they reach. */
const MITE_LEGS = [
  [0.9, 0.5],
  [0.45, 0.2],
  [-0.2, -0.2],
  [-0.6, -0.6],
] as const;

/** A red velvet mite, about 2.4 mm long. */
export function miteShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-0.2, 0.75, 0], [1.05, 0.62, 0.85], VELVET);
  mesh.ball([0.75, 0.6, 0], [0.42, 0.34, 0.42], VELVET);
  for (const side of [-1, 1]) {
    MITE_LEGS.forEach(([x, out], k) => {
      const step = turnOf(k, side, WAYS.mite.stepMm);
      const knee: Vec3 = [x + out, 0.75, side * 1.2];
      mesh.rod([x, 0.5, side * 0.5], knee, 0.09, VELVET, [0, step / 2]);
      mesh.rod(knee, [x + out * 1.7, 0, side * 1.6], 0.07, VELVET, [step / 2, step]);
    });
  }
  return mesh.build();
}
