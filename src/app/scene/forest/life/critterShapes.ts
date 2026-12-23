import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from '@view3d/gfx/three';
import { lathe, sphere, type Vec3, vertexNormals } from '../undergrowth/meshMath';

const BLACK: Vec3 = [0.012, 0.011, 0.012];
const FUR: Vec3 = [0.05, 0.04, 0.035];
const PALE_EDGE: Vec3 = [0.8, 0.8, 0.8];
const WHITE: Vec3 = [1, 1, 1];
const RED: Vec3 = [0.62, 0.035, 0.015];
const SNAIL_SKIN: Vec3 = [0.3, 0.23, 0.15];
const SHELL: Vec3 = [0.5, 0.33, 0.14];
/** The points across the shell's tube the dark bands run along. */
const BANDED: ReadonlySet<number> = new Set([1, 3]);
const BAND: Vec3 = [0.16, 0.08, 0.035];

/** Collects an animal's parts (mm, facing +x, its foot at y = 0) for `CritterMaterial`. */
export class CritterMesh {
  readonly #position: number[] = [];
  readonly #normal: number[] = [];
  readonly #colour: number[] = [];
  /**
   * By vertex: which wing it is on (−1 left, 1 right, 0 none), how far its tint shows, and how
   * far it steps with its leg (mm; the sign says in which turn).
   */
  readonly #part: number[] = [];
  readonly #index: number[] = [];

  add(
    points: readonly number[],
    triangles: readonly number[],
    colourAt: (x: number, y: number, z: number) => Vec3,
    wing = 0,
    stepAt: ((vertex: number) => number) | null = null,
  ): void {
    const first = this.#position.length / 3;
    this.#position.push(...points);
    this.#normal.push(...vertexNormals(points, triangles));
    for (let k = 0; k < points.length; k += 3) {
      const [x = 0, y = 0, z = 0] = [points[k], points[k + 1], points[k + 2]];
      this.#colour.push(...colourAt(x, y, z));
      this.#part.push(wing, wing === 0 ? 0 : 1, stepAt?.(k / 3) ?? 0);
    }
    for (const corner of triangles) this.#index.push(first + corner);
  }

  ball(centre: Vec3, radii: Vec3, colour: Vec3 | ((x: number, y: number, z: number) => Vec3)) {
    const { points, triangles } = sphere(3);
    const placed = points.map((v, k) => (centre[k % 3] ?? 0) + v * (radii[k % 3] ?? 0));
    this.add(placed, triangles, typeof colour === 'function' ? colour : () => colour);
  }

  /**
   * A thin rod from `from` to `to`; a leg's steps by `steps` (mm) at each of the two ends.
   */
  rod(from: Vec3, to: Vec3, radius: number, colour: Vec3, steps?: readonly [number, number]) {
    const { points, triangles } = lathe(
      [
        [radius, 0],
        [radius * 0.7, 1],
      ],
      5,
    );
    const along: number[] = [];
    for (let k = 0; k < points.length; k += 3) {
      const t = points[k + 1] ?? 0;
      along.push(t);
      points[k] = from[0] + (to[0] - from[0]) * t + (points[k] ?? 0);
      points[k + 1] = from[1] + (to[1] - from[1]) * t;
      points[k + 2] = from[2] + (to[2] - from[2]) * t + (points[k + 2] ?? 0);
    }
    const [near, far] = steps ?? [0, 0];
    this.add(
      points,
      triangles,
      () => colour,
      0,
      (v) => near + (far - near) * (along[v] ?? 0),
    );
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normal, 3));
    geometry.setAttribute('shade', new Float32BufferAttribute(this.#colour, 3));
    geometry.setAttribute('part', new Float32BufferAttribute(this.#part, 3));
    geometry.setIndex(new Uint32BufferAttribute(this.#index, 1));
    return geometry;
  }
}

/** The wings' outlines, from the body out (x ahead, y to the side; mm). */
const FORE_WING = [
  [2.4, 0.6],
  [6, 6],
  [8.2, 12],
  [8.6, 16.5],
  [7, 18],
  [4, 16.6],
  [1.2, 13.4],
  [-0.6, 8.5],
  [-0.8, 0.6],
] as const;
const HIND_WING = [
  [0.6, 0.6],
  [0.4, 7],
  [-0.6, 11.5],
  [-4, 13.6],
  [-8, 12],
  [-10.6, 8],
  [-10, 4],
  [-6.5, 1.4],
  [-2.4, 0.6],
] as const;

/** A butterfly, about 36 mm across; its wings lie flat and take the instance's tint. */
export function butterflyShape(): BufferGeometry {
  const mesh = new CritterMesh();
  mesh.ball([-3.4, 0.9, 0], [5.6, 0.9, 0.9], FUR);
  mesh.ball([1.4, 1.1, 0], [2.4, 1.3, 1.25], FUR);
  mesh.ball([4.1, 1.2, 0], [1.1, 1, 1], BLACK);
  for (const side of [-1, 1] as const) {
    mesh.rod([4.8, 1.6, side * 0.5], [10, 4.6, side * 4], 0.12, BLACK);
    wing(mesh, FORE_WING, side, 1.5);
    wing(mesh, HIND_WING, side, 1.2);
  }
  return mesh.build();
}

/** One wing: rings from its middle out, a pale line and a dark edge at its rim. */
function wing(
  mesh: CritterMesh,
  outline: readonly (readonly [number, number])[],
  side: -1 | 1,
  height: number,
): void {
  const rim = smoothed(outline);
  const middle = [0, 1].map((k) => rim.reduce((sum, p) => sum + (p[k as 0 | 1] ?? 0), 0));
  const [cx, cz] = [(middle[0] ?? 0) / rim.length, (middle[1] ?? 0) / rim.length];
  const rings = [0, 0.55, 0.84, 0.88, 1];
  const points: number[] = [];
  const shares: number[] = [];
  for (const ring of rings) {
    for (const [x, z] of rim) {
      points.push(cx + (x - cx) * ring, height, side * (cz + (z - cz) * ring));
      shares.push(ring);
    }
  }
  const triangles: number[] = [];
  const n = rim.length;
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [r * n + k, r * n + ((k + 1) % n)];
      triangles.push(a, a + n, b, b, a + n, b + n);
    }
  }
  let vertex = 0;
  const colourAt = (_x: number, _y: number, z: number): Vec3 => {
    const share = shares[vertex++] ?? 0;
    // Dark only at the outer rim, not along the body.
    if (share > 0.86 && Math.abs(z) > 5) return BLACK;
    return share > 0.8 ? PALE_EDGE : WHITE;
  };
  mesh.add(points, triangles, colourAt, side);
}

/** The closed curve through `points` (Catmull–Rom), four pieces a side. */
function smoothed(points: readonly (readonly [number, number])[]): [number, number][] {
  const n = points.length;
  const at = (k: number) => points[(k + n) % n] ?? [0, 0];
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      const along = (e: 0 | 1) =>
        0.5 *
        (2 * b[e] +
          (c[e] - a[e]) * t +
          (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t +
          (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t);
      out.push([along(0), along(1)]);
    }
  }
  return out;
}

/** The seven spots on a ladybird's wing cases: ahead, to the side (shares of its half length). */
const SPOTS = [
  [0.62, 0],
  [0.22, 0.52],
  [0.22, -0.52],
  [-0.24, 0.3],
  [-0.24, -0.3],
  [-0.5, 0.62],
  [-0.5, -0.62],
] as const;

/** How far a ladybird's foot goes ahead of its middle place (mm). */
export const LADYBIRD_STEP_MM = 0.55;

/** A seven-spot ladybird, 7 mm long. */
export function ladybirdShape(): BufferGeometry {
  const mesh = new CritterMesh();
  const [long, wide] = [3.3, 2.7];
  const { points, triangles } = sphere(5);
  const back = points.map((v, k) =>
    k % 3 === 0 ? v * long : k % 3 === 1 ? 0.7 + Math.max(0, v) * 2.5 : v * wide,
  );
  mesh.add(back, triangles, (x, y, z) => {
    if (y < 0.8 || Math.abs(z) < 0.05) return BLACK;
    const spot = SPOTS.some(([sx, sz]) => Math.hypot(x - sx * long, z - sz * wide) < 0.62);
    return spot ? BLACK : RED;
  });
  mesh.ball([3.1, 1.3, 0], [1.1, 0.95, 1.5], (x, _y, z) =>
    Math.abs(z) > 0.85 && x > 2.9 ? PALE_EDGE : BLACK,
  );
  for (const side of [-1, 1]) {
    [1.8, 0.2, -1.4].forEach((x, k) => {
      const turn = (k % 2 === 0 ? 1 : -1) * side * LADYBIRD_STEP_MM;
      mesh.rod([x, 0.9, side * 2], [x + 0.2, 0, side * 3.7], 0.2, BLACK, [0, turn]);
    });
  }
  return mesh.build();
}

/** A snail about 30 mm long, its coiled shell banded. */
export function snailShape(): BufferGeometry {
  const mesh = new CritterMesh();
  snailBody(mesh);
  for (const side of [-1, 1]) {
    mesh.rod([14, 4.2, side * 1.1], [18.5, 9, side * 2.6], 0.45, SNAIL_SKIN);
    mesh.ball([18.5, 9.1, side * 2.6], [0.6, 0.6, 0.6], BLACK);
    mesh.rod([15.5, 2, side * 0.9], [18, 1.4, side * 1.8], 0.35, SNAIL_SKIN);
  }
  snailShell(mesh);
  return mesh.build();
}

function snailBody(mesh: CritterMesh): void {
  const { points, triangles } = sphere(4);
  const body: number[] = [];
  for (let k = 0; k < points.length; k += 3) {
    const [x = 0, y = 0, z = 0] = [points[k], points[k + 1], points[k + 2]];
    // Flat below, its head raised, its tail drawn out thin.
    const thick = 0.35 + 0.65 * Math.min(1, (x + 1) * 0.9);
    const head = Math.max(0, x - 0.45) * 4.2;
    body.push(
      x * 16,
      Math.max(0, y * 3 * thick + 1.2) + head * (y > -0.3 ? 1 : 0),
      z * 3.6 * thick,
    );
  }
  mesh.add(body, triangles, () => SNAIL_SKIN);
}

/** A tube coiling out from the shell's tip, on its edge over the body and leaning to one side. */
function snailShell(mesh: CritterMesh): void {
  const [steps, sides, turns] = [96, 14, 3.4];
  const points: number[] = [];
  const triangles: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = -t * turns * Math.PI * 2 + 0.4;
    const grown = 0.06 + 0.94 * t ** 1.7;
    const [reach, tube] = [6.2 * grown, 4.3 * grown];
    const aside = 4.6 * (1 - grown);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const out = reach + Math.cos(a) * tube;
      points.push(
        -2 + Math.cos(angle) * out,
        11.2 + Math.sin(angle) * out,
        aside + Math.sin(a) * tube,
      );
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < sides; k++) {
      const [a, b] = [i * sides + k, i * sides + ((k + 1) % sides)];
      triangles.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  let vertex = 0;
  mesh.add(points, triangles, () => {
    const across = vertex++ % sides;
    // The same on both sides: 0 is its outer rim, 7 its inner one.
    return BANDED.has(Math.min(across, sides - across)) ? BAND : SHELL;
  });
}
