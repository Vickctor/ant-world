/** The triangles are kept by squares this wide (mm). */
const SQUARE_MM = 4;

/**
 * How high a heap of triangles stands over any point of the ground (M9-07): the triangles over
 * each small square are listed once, so a look-up tries only a few. Allocates nothing then.
 */
export class TriangleGround {
  readonly #points: Float32Array;
  readonly #triangles: Uint32Array;
  readonly #halfMm: number;
  readonly #side: number;
  /** By square: where its triangles begin in `#listed`; one more at the end. */
  readonly #first: Uint32Array;
  readonly #listed: Uint32Array;
  /** The triangle the last look-up found highest. */
  #topmost = -1;

  constructor(points: readonly number[], triangles: readonly number[], halfMm: number) {
    this.#points = new Float32Array(points);
    this.#triangles = new Uint32Array(triangles);
    this.#halfMm = halfMm;
    this.#side = Math.ceil((2 * halfMm) / SQUARE_MM);
    this.#first = new Uint32Array(this.#side * this.#side + 1);
    this.#eachSquare((square) => {
      this.#first[square + 1] = (this.#first[square + 1] ?? 0) + 1;
    });
    for (let k = 1; k < this.#first.length; k++) {
      this.#first[k] = (this.#first[k] ?? 0) + (this.#first[k - 1] ?? 0);
    }
    const next = this.#first.slice();
    this.#listed = new Uint32Array(this.#first.at(-1) ?? 0);
    this.#eachSquare((square, t) => {
      const at = next[square] ?? 0;
      this.#listed[at] = t;
      next[square] = at + 1;
    });
  }

  /** The highest triangle's height at (x, z) (mm); −∞ where there is none. */
  topAt(x: number, z: number): number {
    this.#topmost = -1;
    const [i, j] = [this.#line(x), this.#line(z)];
    let top = Number.NEGATIVE_INFINITY;
    if (i < 0 || j < 0 || i >= this.#side || j >= this.#side) return top;
    const square = j * this.#side + i;
    const end = this.#first[square + 1] ?? 0;
    for (let k = this.#first[square] ?? 0; k < end; k++) {
      const triangle = this.#listed[k] ?? 0;
      const height = this.#heightOn(triangle * 3, x, z);
      if (height <= top) continue;
      top = height;
      this.#topmost = triangle;
    }
    return top;
  }

  /** The highest triangle's number at (x, z); −1 where there is none. */
  triangleAt(x: number, z: number): number {
    this.topAt(x, z);
    return this.#topmost;
  }

  #line(v: number): number {
    return Math.floor((v + this.#halfMm) / SQUARE_MM);
  }

  /** The height of the triangle at `t` over (x, z); −∞ beside it. */
  #heightOn(t: number, x: number, z: number): number {
    const p = this.#points;
    const a = (this.#triangles[t] ?? 0) * 3;
    const b = (this.#triangles[t + 1] ?? 0) * 3;
    const c = (this.#triangles[t + 2] ?? 0) * 3;
    const [ax, ay, az] = [p[a] ?? 0, p[a + 1] ?? 0, p[a + 2] ?? 0];
    const [ux, uz] = [(p[b] ?? 0) - ax, (p[b + 2] ?? 0) - az];
    const [vx, vz] = [(p[c] ?? 0) - ax, (p[c + 2] ?? 0) - az];
    const area = ux * vz - vx * uz;
    if (Math.abs(area) < 1e-9) return Number.NEGATIVE_INFINITY;
    const u = ((x - ax) * vz - vx * (z - az)) / area;
    const v = (ux * (z - az) - (x - ax) * uz) / area;
    if (u < 0 || v < 0 || u + v > 1) return Number.NEGATIVE_INFINITY;
    return ay + u * ((p[b + 1] ?? 0) - ay) + v * ((p[c + 1] ?? 0) - ay);
  }

  /** Calls `visit` with every square a triangle's box touches, and the triangle's number. */
  #eachSquare(visit: (square: number, triangle: number) => void): void {
    const last = this.#side - 1;
    const line = (v: number) => Math.min(last, Math.max(0, this.#line(v)));
    for (let t = 0; t < this.#triangles.length; t += 3) {
      let [x0, z0] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
      let [x1, z1] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
      for (let k = 0; k < 3; k++) {
        const corner = (this.#triangles[t + k] ?? 0) * 3;
        const [x, z] = [this.#points[corner] ?? 0, this.#points[corner + 2] ?? 0];
        [x0, x1] = [Math.min(x0, x), Math.max(x1, x)];
        [z0, z1] = [Math.min(z0, z), Math.max(z1, z)];
      }
      for (let j = line(z0); j <= line(z1); j++) {
        for (let i = line(x0); i <= line(x1); i++) visit(j * this.#side + i, t / 3);
      }
    }
  }
}
