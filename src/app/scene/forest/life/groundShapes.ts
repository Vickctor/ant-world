import type { BufferGeometry } from '@view3d/gfx/three';
import type { Vec3 } from '../undergrowth/meshMath';
import { CritterMesh } from './critterShapes';

const WORM: Vec3 = [0.27, 0.125, 0.095];
const WORM_SEAM: Vec3 = [0.185, 0.085, 0.068];
const SADDLE: Vec3 = [0.36, 0.19, 0.13];
const MILLIPEDE: Vec3 = [0.035, 0.028, 0.026];
const MILLIPEDE_SEAM: Vec3 = [0.12, 0.085, 0.055];
const LEG: Vec3 = [0.2, 0.15, 0.1];
const GREEN: Vec3 = [0.13, 0.24, 0.04];
const STRAW: Vec3 = [0.32, 0.25, 0.1];
const DARK: Vec3 = [0.02, 0.018, 0.015];
const TUBE_SIDES = 10;

export interface Tube {
  readonly longMm: number;
  readonly rings: number;
  /** Half as thick as this at `t` (0 its tail, 1 its head). */
  readonly thick: (t: number) => number;
  /** Aside of its line there. */
  readonly bend: (t: number) => number;
  readonly colour: (ring: number, t: number) => Vec3;
  /** How far that part goes to and fro as it creeps on (mm). */
  readonly step?: (t: number) => number;
}

/** A long body on the ground, its head at +x. */
export function tube(mesh: CritterMesh, { longMm, rings, thick, bend, colour, step }: Tube): void {
  const points: number[] = [];
  const triangles: number[] = [];
  const shareOf = (ring: number) => ring / rings;
  for (let r = 0; r <= rings; r++) {
    const t = shareOf(r);
    const radius = thick(t);
    for (let k = 0; k < TUBE_SIDES; k++) {
      const a = (k / TUBE_SIDES) * Math.PI * 2;
      const high = radius * (1 + Math.sin(a));
      points.push((t - 0.5) * longMm, high, bend(t) + Math.cos(a) * radius);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k < TUBE_SIDES; k++) {
      const next = (k + 1) % TUBE_SIDES;
      const [a, b] = [r * TUBE_SIDES + k, r * TUBE_SIDES + next];
      triangles.push(a, a + TUBE_SIDES, b, b, a + TUBE_SIDES, b + TUBE_SIDES);
    }
  }
  let vertex = 0;
  const ringOf = (v: number) => Math.floor(v / TUBE_SIDES);
  const colourAt = (): Vec3 => {
    const ring = ringOf(vertex++);
    return colour(ring, shareOf(ring));
  };
  mesh.add(points, triangles, colourAt, 0, step ? (v) => step(shareOf(ringOf(v))) : null);
}

/** An earthworm, 85 mm long: ringed, with its paler saddle; it creeps by growing long and short. */
export function earthwormShape(): BufferGeometry {
  const mesh = new CritterMesh();
  tube(mesh, {
    ...{ longMm: 85, rings: 96 },
    thick: (t) => 1.9 * Math.min(1, Math.sqrt(t * 9), Math.sqrt((1 - t) * 6)) + 0.05,
    bend: (t) => 7 * Math.sin(t * 8.2) * Math.sin(Math.PI * t),
    colour: (ring, t) => {
      if (t > 0.68 && t < 0.77) return SADDLE;
      return ring % 3 === 0 ? WORM_SEAM : WORM;
    },
    step: (t) => (t - 0.5) * 9,
  });
  return mesh.build();
}

/** A round-backed millipede, 32 mm long, on many short legs. */
export function millipedeShape(): BufferGeometry {
  const mesh = new CritterMesh();
  const bend = (t: number) => 2.4 * Math.sin(t * 7);
  const lift = 0.9;
  tube(mesh, {
    ...{ longMm: 32, rings: 60, bend },
    thick: (t) => 1.35 * Math.min(1, Math.sqrt(t * 14), Math.sqrt((1 - t) * 18)) + 0.03,
    colour: (ring) => (ring % 3 === 0 ? MILLIPEDE_SEAM : MILLIPEDE),
  });
  const pairs = 24;
  for (let k = 0; k < pairs; k++) {
    const t = 0.06 + (0.88 * k) / pairs;
    const x = (t - 0.5) * 32;
    for (const side of [-1, 1]) {
      const z = bend(t);
      const foot: Vec3 = [x + 0.3, 0, z + side * 2.5];
      // A wave runs along them, eight to a turn.
      const step = 0.5 * Math.sin((k / 8) * Math.PI * 2);
      mesh.rod([x, lift, z + side * 0.8], foot, 0.13, LEG, [0, step]);
    }
  }
  for (const side of [-1, 1]) {
    mesh.rod([15.6, 1.6, side * 0.5 + bend(1)], [18.4, 1.9, side * 1.9 + bend(1)], 0.14, LEG);
  }
  return mesh.build();
}

/** A bush cricket, 22 mm long, on its long folded hind legs. */
export function bushCricketShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-2, 5, 0], [9, 2.1, 1.8], (_x, y) => (y > 5.6 ? STRAW : GREEN));
  mesh.ball([5.6, 5.6, 0], [3, 2.6, 2], GREEN);
  mesh.ball([9, 6, 0], [1.7, 2.3, 1.7], (_x, y) => (y > 6.4 ? STRAW : GREEN));
  for (const side of [-1, 1]) {
    mesh.ball([9.6, 6.9, side * 1.4], [0.7, 0.8, 0.5], DARK);
    // Feelers longer than its body.
    mesh.rod([10, 7.8, side * 0.6], [20, 15, side * 5], 0.13, STRAW);
    mesh.rod([20, 15, side * 5], [33, 17, side * 13], 0.09, STRAW);
    // The thigh up and back, the shin down again.
    const knee: Vec3 = [-9.5, 11.2, side * 4];
    mesh.rod([1.5, 5, side * 1.8], [-4, 8.2, side * 3], 1.05, GREEN);
    mesh.rod([-4, 8.2, side * 3], knee, 0.75, GREEN);
    mesh.rod(knee, [-3.4, 0.2, side * 4.6], 0.32, STRAW);
    mesh.rod([5.4, 4, side * 1.6], [6.4, 0, side * 4.6], 0.32, STRAW);
    mesh.rod([2.6, 4, side * 1.6], [1.8, 0, side * 4.6], 0.32, STRAW);
  }
  return mesh.build();
}
