export type Vec3 = readonly [number, number, number];

/** Smooth normals of a surface: at every point the mean of its faces', the larger the more. */
export function vertexNormals(points: readonly number[], triangles: readonly number[]): number[] {
  const out = new Array<number>(points.length).fill(0);
  for (let t = 0; t < triangles.length; t += 3) {
    const corners = [triangles[t] ?? 0, triangles[t + 1] ?? 0, triangles[t + 2] ?? 0] as const;
    const [a, b, c] = corners.map((k) => pointAt(points, k)) as [Vec3, Vec3, Vec3];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const corner of corners) {
      for (let k = 0; k < 3; k++) {
        out[corner * 3 + k] = (out[corner * 3 + k] ?? 0) + (normal[k] ?? 0);
      }
    }
  }
  for (let k = 0; k < out.length; k += 3) {
    const [x, y, z] = pointAt(out, k / 3);
    const size = Math.hypot(x, y, z) || 1;
    out[k] = x / size;
    out[k + 1] = y / size;
    out[k + 2] = z / size;
  }
  return out;
}

function pointAt(points: readonly number[], k: number): Vec3 {
  return [points[k * 3] ?? 0, points[k * 3 + 1] ?? 0, points[k * 3 + 2] ?? 0];
}

/** A surface of xyz triples and its triangles. */
export interface Shape {
  readonly points: number[];
  readonly triangles: number[];
}

/** A round shape standing up: rings of `sides` at the (radius, height) pairs of `profile`. */
export function lathe(profile: readonly (readonly [number, number])[], sides: number): Shape {
  const points: number[] = [];
  const triangles: number[] = [];
  for (const [radius, height] of profile) {
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      points.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    }
  }
  for (let i = 0; i + 1 < profile.length; i++) {
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      const [a, b] = [i * sides + k, i * sides + next];
      triangles.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  return { points, triangles };
}

/**
 * A round rod along `path`, its ring at every point `radii` wide and square to the way on. The
 * way is taken as roughly level, as a root's or a twig's on the ground is.
 */
export function rod(path: readonly Vec3[], radii: readonly number[], sides: number): Shape {
  const points: number[] = [];
  const triangles: number[] = [];
  path.forEach(([x, y, z], i) => {
    const before = path[Math.max(0, i - 1)] ?? path[i];
    const after = path[Math.min(path.length - 1, i + 1)] ?? path[i];
    const [dx, dz] = [
      (after?.[0] ?? 0) - (before?.[0] ?? 0),
      (after?.[2] ?? 0) - (before?.[2] ?? 0),
    ];
    const size = Math.hypot(dx, dz) || 1;
    const radius = radii[i] ?? 0;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const across = Math.cos(angle) * radius;
      points.push(x - (dz / size) * across, y + Math.sin(angle) * radius, z + (dx / size) * across);
      if (i === 0) continue;
      const next = (k + 1) % sides;
      const [a, b] = [(i - 1) * sides + k, (i - 1) * sides + next];
      triangles.push(a, a + sides, b, b, a + sides, b + sides);
    }
  });
  return { points, triangles };
}

const spheres = new Map<number, Shape>();

/** The unit sphere of an icosahedron divided `level` times; shared, do not change it. */
export function sphere(level: number): Shape {
  let made = spheres.get(level);
  if (!made) {
    made = level === 0 ? icosahedron() : divided(sphere(level - 1));
    spheres.set(level, made);
  }
  return made;
}

function icosahedron(): Shape {
  const g = (1 + Math.sqrt(5)) / 2;
  const size = Math.hypot(1, g);
  // biome-ignore format: a compact table of the 12 vertices
  const points = [
    -1, g, 0, 1, g, 0, -1, -g, 0, 1, -g, 0,
    0, -1, g, 0, 1, g, 0, -1, -g, 0, 1, -g,
    g, 0, -1, g, 0, 1, -g, 0, -1, -g, 0, 1,
  ].map((v) => v / size);
  // biome-ignore format: a compact table of the 20 faces
  const triangles = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  return { points, triangles };
}

/** Every triangle in four, its new corners out on the sphere. */
function divided({ points, triangles }: Shape): Shape {
  const out: Shape = { points: [...points], triangles: [] };
  const middles = new Map<string, number>();
  const between = (a: number, b: number): number => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let k = middles.get(key);
    if (k === undefined) {
      const [p, q] = [pointAt(points, a), pointAt(points, b)];
      const m = [p[0] + q[0], p[1] + q[1], p[2] + q[2]] as const;
      const size = Math.hypot(...m);
      k = out.points.length / 3;
      out.points.push(m[0] / size, m[1] / size, m[2] / size);
      middles.set(key, k);
    }
    return k;
  };
  for (let t = 0; t < triangles.length; t += 3) {
    const [a = 0, b = 0, c = 0] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const [ab, bc, ca] = [between(a, b), between(b, c), between(c, a)];
    out.triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return out;
}
