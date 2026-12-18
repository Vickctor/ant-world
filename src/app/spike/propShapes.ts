import { icosphereFaces, type PropMeshBuilder, type Rgb } from './propMesh';

const CUT: Rgb = [0.72, 0.58, 0.4];

/** Shapes the forest stand-ins are made of (M7-01): tubes that bend and squashed balls. */

const TUBE_SIDES = 10;

/**
 * A tube along `at(t)`, t 0 … 1, of radius `radiusAt(t)`: every ring stands square to the
 * tube's own direction, so it is round lying down as well as standing. `caps` closes the ends
 * with the wood's paler cut.
 */
export function addTube(
  mesh: PropMeshBuilder,
  at: (t: number, out: number[]) => void,
  radiusAt: (t: number) => number,
  colour: Rgb,
  segments: number,
  caps = false,
): void {
  const rings: number[][][] = [];
  for (let s = 0; s <= segments; s++) rings.push(tubeRing(at, radiusAt, s / segments));
  for (let s = 0; s < segments; s++) bridgeRings(mesh, rings[s] ?? [], rings[s + 1] ?? [], colour);
  if (!caps) return;
  capRing(mesh, rings[0] ?? [], true);
  capRing(mesh, rings[segments] ?? [], false);
}

/** The bark between two rings, shaded round and furrowed along. */
function bridgeRings(
  mesh: PropMeshBuilder,
  near: readonly number[][],
  far: readonly number[][],
  colour: Rgb,
): void {
  for (let k = 0; k < TUBE_SIDES; k++) {
    const next = (k + 1) % TUBE_SIDES;
    const shade = 0.78 + 0.22 * Math.cos((k / TUBE_SIDES) * Math.PI * 2 - 1.2);
    const furrow = k % 2 === 0 ? 1 : 0.9;
    const tone = (channel: 0 | 1 | 2) => colour[channel] * shade * furrow;
    mesh.triangle(near[k] ?? [], far[k] ?? [], near[next] ?? [], tone);
    mesh.triangle(near[next] ?? [], far[k] ?? [], far[next] ?? [], tone);
  }
}

/** The ring of the tube at `t`: TUBE_SIDES points square to its direction there. */
function tubeRing(
  at: (t: number, out: number[]) => void,
  radiusAt: (t: number) => number,
  t: number,
): number[][] {
  const centre = [0, 0, 0];
  const ahead = [0, 0, 0];
  const behind = [0, 0, 0];
  at(t, centre);
  at(Math.min(1, t + 0.01), ahead);
  at(Math.max(0, t - 0.01), behind);
  const dir = unit([0, 1, 2].map((k) => (ahead[k] ?? 0) - (behind[k] ?? 0)));
  // A side that is not along the tube: up, unless the tube stands up.
  const helper = Math.abs(dir[1] ?? 0) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = unit(cross(dir, helper));
  const v = cross(dir, u);
  const radius = radiusAt(t);
  const ring: number[][] = [];
  for (let k = 0; k < TUBE_SIDES; k++) {
    const angle = (k / TUBE_SIDES) * Math.PI * 2;
    const c = Math.cos(angle) * radius;
    const s = Math.sin(angle) * radius;
    ring.push([0, 1, 2].map((n) => (centre[n] ?? 0) + (u[n] ?? 0) * c + (v[n] ?? 0) * s));
  }
  return ring;
}

/** Closes a ring with the cut wood's pale rings. */
function capRing(mesh: PropMeshBuilder, ring: readonly number[][], start: boolean): void {
  const centre = [0, 1, 2].map((n) => ring.reduce((sum, p) => sum + (p[n] ?? 0), 0) / ring.length);
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k] ?? [];
    const b = ring[(k + 1) % ring.length] ?? [];
    if (start) mesh.triangle(centre, b, a, (channel) => CUT[channel]);
    else mesh.triangle(centre, a, b, (channel) => CUT[channel]);
  }
}

function cross(a: readonly number[], b: readonly number[]): number[] {
  const [ax = 0, ay = 0, az = 0] = a;
  const [bx = 0, by = 0, bz = 0] = b;
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function unit(v: readonly number[]): number[] {
  const length = Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0) || 1;
  return v.map((x) => x / length);
}

/** An icosphere scaled by `scale` (x, y, z radii) at `centre`, the top half lit. */
export function addBall(
  mesh: PropMeshBuilder,
  centre: readonly number[],
  scale: readonly number[],
  colour: Rgb,
): void {
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  const place = (direction: readonly number[], out: number[]) => {
    for (let k = 0; k < 3; k++) out[k] = (centre[k] ?? 0) + (direction[k] ?? 0) * (scale[k] ?? 0);
  };
  for (const [u, v, w] of icosphereFaces()) {
    place(u, a);
    place(v, b);
    place(w, c);
    mesh.triangle(a, b, c, (k) => colour[k] * (0.8 + 0.2 * ((u[1] ?? 0) + 1)));
  }
}
