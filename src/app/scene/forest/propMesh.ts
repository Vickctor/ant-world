import type { PropMesh } from '@view3d/garden/GardenPropsView';

/** A colour, 0 … 1 per channel. */
export type Rgb = readonly [number, number, number];

/**
 * The stand-in props' building blocks (M0-07, M7-01): flat-shaded triangles merged into one
 * mesh, stems, leaves and a once-subdivided icosphere.
 */
/** A six-sided tapering stem along `at(t)`, t from 0 (ground) to 1 (top). */
export function addStem(
  mesh: PropMeshBuilder,
  at: (t: number, out: number[]) => void,
  baseRadius: number,
  topRadius: number,
  color: Rgb,
): void {
  const segments = 4;
  const sides = 6;
  const p0: number[] = [0, 0, 0];
  const p1: number[] = [0, 0, 0];
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  const d: number[] = [0, 0, 0];
  for (let s = 0; s < segments; s++) {
    const t0 = s / segments;
    const t1 = (s + 1) / segments;
    at(t0, p0);
    at(t1, p1);
    const r0 = baseRadius + (topRadius - baseRadius) * t0;
    const r1 = baseRadius + (topRadius - baseRadius) * t1;
    for (let k = 0; k < sides; k++) {
      const angle0 = (k / sides) * Math.PI * 2;
      const angle1 = ((k + 1) / sides) * Math.PI * 2;
      ring(p0, r0, angle0, a);
      ring(p0, r0, angle1, b);
      ring(p1, r1, angle0, c);
      ring(p1, r1, angle1, d);
      const shade = 0.85 + 0.15 * Math.cos(angle0 - 0.6);
      mesh.triangle(a, c, b, (channel) => color[channel] * shade);
      mesh.triangle(b, c, d, (channel) => color[channel] * shade);
    }
  }
}

export function ring(
  centre: readonly number[],
  radius: number,
  angle: number,
  out: number[],
): void {
  out[0] = (centre[0] ?? 0) + Math.cos(angle) * radius;
  out[1] = centre[1] ?? 0;
  out[2] = (centre[2] ?? 0) + Math.sin(angle) * radius;
}

/** A pointed leaf from `base`, along `yaw`, rising by `pitch` radians, folded on its midrib. */
export function addLeaf(
  mesh: PropMeshBuilder,
  base: readonly number[],
  yaw: number,
  pitch: number,
  length: number,
  width: number,
  color: Rgb,
  shade: number,
): void {
  const point = (along: number, side: number, out: number[]): void => {
    // Rises along the midrib and droops towards the tip; the halves fold up a little.
    const rise = Math.sin(pitch) * along - (0.35 * (along * along)) / length;
    const fold = Math.abs(side) * 0.25;
    const forward = Math.cos(pitch) * along;
    out[0] = (base[0] ?? 0) + Math.cos(yaw) * forward - Math.sin(yaw) * side;
    out[1] = (base[1] ?? 0) + rise + fold;
    out[2] = (base[2] ?? 0) + Math.sin(yaw) * forward + Math.cos(yaw) * side;
  };
  const stalk: number[] = [0, 0, 0];
  const left: number[] = [0, 0, 0];
  const right: number[] = [0, 0, 0];
  const mid: number[] = [0, 0, 0];
  const tip: number[] = [0, 0, 0];
  point(length * 0.12, 0, stalk);
  point(length * 0.45, width / 2, left);
  point(length * 0.45, -width / 2, right);
  point(length * 0.45, 0, mid);
  point(length, 0, tip);
  const lit = (channel: 0 | 1 | 2) => color[channel] * shade;
  const dim = (channel: 0 | 1 | 2) => color[channel] * shade * 0.88;
  mesh.triangle(stalk, mid, left, lit);
  mesh.triangle(stalk, right, mid, dim);
  mesh.triangle(mid, tip, left, lit);
  mesh.triangle(mid, right, tip, dim);
}

/** x, z pairs of a pointed oval leaf outline around its centre, `points` points. */
export function leafOutline(length: number, width: number, points: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < points; k++) {
    const t = (k / points) * Math.PI * 2;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    out.push((length / 2) * cos, (width / 2) * sin * (1 - 0.35 * cos * cos));
  }
  return out;
}

let icosphereCache: [number[], number[], number[]][] | null = null;

/** The faces of a once-subdivided unit icosahedron (80 triangles), outward winding. */
export function icosphereFaces(): readonly [number[], number[], number[]][] {
  if (icosphereCache) return icosphereCache;
  const g = (1 + Math.sqrt(5)) / 2;
  // biome-ignore format: a compact table of the 12 icosahedron vertices
  const vertices = [
    [-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0],
    [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g],
    [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1],
  ].map(normalise);
  // biome-ignore format: a compact table of the 20 icosahedron faces
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const out: [number[], number[], number[]][] = [];
  for (const [i, j, k] of faces) {
    const a = vertices[i ?? 0] ?? [0, 1, 0];
    const b = vertices[j ?? 0] ?? [0, 1, 0];
    const c = vertices[k ?? 0] ?? [0, 1, 0];
    const ab = normalise(a.map((v, n) => v + (b[n] ?? 0)));
    const bc = normalise(b.map((v, n) => v + (c[n] ?? 0)));
    const ca = normalise(c.map((v, n) => v + (a[n] ?? 0)));
    out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  icosphereCache = out;
  return out;
}

export function normalise(v: readonly number[]): number[] {
  const length = Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0) || 1;
  return [(v[0] ?? 0) / length, (v[1] ?? 0) / length, (v[2] ?? 0) / length];
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function hash01(value: number): number {
  const s = Math.sin(value * 12.9898) * 43_758.5453;
  return s - Math.floor(s);
}

/** Collects flat-shaded triangles; built once, so plain arrays are fine. */
export class PropMeshBuilder {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #colors: number[] = [];

  triangle(
    a: readonly number[],
    b: readonly number[],
    c: readonly number[],
    color: (channel: 0 | 1 | 2) => number,
  ): void {
    const [nx, ny, nz] = faceNormal(a, b, c);
    const r = byte(color(0));
    const g = byte(color(1));
    const bl = byte(color(2));
    for (const p of [a, b, c]) {
      this.#positions.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
      this.#normals.push(nx, ny, nz);
      this.#colors.push(r, g, bl);
    }
  }

  build(): PropMesh {
    return {
      positions: Float32Array.from(this.#positions),
      normals: Float32Array.from(this.#normals),
      colors: Uint8Array.from(this.#colors),
    };
  }
}

/** The unit normal of triangle a, b, c (counter-clockwise front). */
function faceNormal(
  a: readonly number[],
  b: readonly number[],
  c: readonly number[],
): [number, number, number] {
  const ux = (b[0] ?? 0) - (a[0] ?? 0);
  const uy = (b[1] ?? 0) - (a[1] ?? 0);
  const uz = (b[2] ?? 0) - (a[2] ?? 0);
  const vx = (c[0] ?? 0) - (a[0] ?? 0);
  const vy = (c[1] ?? 0) - (a[1] ?? 0);
  const vz = (c[2] ?? 0) - (a[2] ?? 0);
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz) || 1;
  return [nx / length, ny / length, nz / length];
}

/** 0 … 1 as a colour byte. */
function byte(value: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * 255);
}
