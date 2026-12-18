/** Floats per upright cylinder: centre x, z, radius, bottom y and top y (mm). */
export const UPRIGHT_FLOATS = 5;

/** A ray: its origin and direction, three numbers each. */
export interface Ray {
  readonly origin: ArrayLike<number>;
  readonly dir: ArrayLike<number>;
}

/** The stretch [enter, exit] of the ray inside a shape; enter > exit: none. */
const span = new Float64Array(2);

/**
 * The upright cylinder the ray meets first (M5-02e): a tree's trunk, a mushroom, a stone. The
 * forest's things are found by these simple shapes, not by their meshes. Returns the index of
 * the cylinder in `cylinders` (UPRIGHT_FLOATS numbers each), or −1 when none is met before
 * `maxT` (in lengths of the ray's direction).
 */
export function pickUpright(ray: Ray, cylinders: ArrayLike<number>, maxT: number): number {
  let best = -1;
  let nearest = maxT;
  const count = Math.floor(cylinders.length / UPRIGHT_FLOATS);
  for (let k = 0; k < count; k++) {
    const t = meetCylinder(ray, cylinders, k * UPRIGHT_FLOATS);
    if (t >= 0 && t < nearest) {
      nearest = t;
      best = k;
    }
  }
  return best;
}

/** Where the ray enters the cylinder at `at`, or −1. */
function meetCylinder(ray: Ray, c: ArrayLike<number>, at: number): number {
  if (!aroundAxis(ray, c[at] ?? 0, c[at + 1] ?? 0, c[at + 2] ?? 0)) return -1;
  let enter = Math.max(0, span[0] ?? 0);
  let exit = span[1] ?? 0;
  if (!betweenHeights(ray, c[at + 3] ?? 0, c[at + 4] ?? 0)) return -1;
  enter = Math.max(enter, span[0] ?? 0);
  exit = Math.min(exit, span[1] ?? 0);
  return enter <= exit ? enter : -1;
}

/** The stretch of the ray within `radius` of the upright axis through (x, z), into `span`. */
function aroundAxis(ray: Ray, x: number, z: number, radius: number): boolean {
  const { origin: o, dir: d } = ray;
  const ox = (o[0] ?? 0) - x;
  const oz = (o[2] ?? 0) - z;
  const dx = d[0] ?? 0;
  const dz = d[2] ?? 0;
  const a = dx * dx + dz * dz;
  const c = ox * ox + oz * oz - radius * radius;
  if (a < 1e-12) {
    // Straight down or up: inside the circle all along, or never.
    span[0] = Number.NEGATIVE_INFINITY;
    span[1] = Number.POSITIVE_INFINITY;
    return c <= 0;
  }
  const b = ox * dx + oz * dz;
  const disc = b * b - a * c;
  if (disc < 0) return false;
  const root = Math.sqrt(disc);
  span[0] = (-b - root) / a;
  span[1] = (-b + root) / a;
  return true;
}

/** The stretch of the ray between heights `bottom` and `top`, into `span`. */
function betweenHeights(ray: Ray, bottom: number, top: number): boolean {
  const oy = ray.origin[1] ?? 0;
  const dy = ray.dir[1] ?? 0;
  if (Math.abs(dy) < 1e-12) {
    span[0] = Number.NEGATIVE_INFINITY;
    span[1] = Number.POSITIVE_INFINITY;
    return oy >= bottom && oy <= top;
  }
  const a = (bottom - oy) / dy;
  const b = (top - oy) / dy;
  span[0] = Math.min(a, b);
  span[1] = Math.max(a, b);
  return true;
}
