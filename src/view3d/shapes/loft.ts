import type { Vector3 } from '../gfx/three';
import type { SurfaceLook, SurfaceMesh } from './SurfaceMesh';

/** One cross-section of a body part: an ellipse at `z`, its middle at height `y`. */
export interface Station {
  readonly z: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

export interface LoftOptions {
  readonly rings: number;
  readonly sides: number;
  /** The share of the length that rounds off at each end. */
  readonly round: readonly [number, number];
  readonly look: (u: number, angle: number) => SurfaceLook;
  /** Scales the radius at a place: segment edges, dents. */
  readonly relief?: (u: number, angle: number) => number;
}

/** Catmull–Rom through four values. */
function spline(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  return (
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t2 * t)
  );
}

/** The cross-section at `u` (0 at the first station, 1 at the last). */
export function stationAt(stations: readonly Station[], u: number): Station {
  const last = stations.length - 1;
  const at = Math.min(last - 1e-6, Math.max(0, u * last));
  const i = Math.floor(at);
  const pick = (k: number): Station =>
    stations[Math.min(last, Math.max(0, k))] ?? { z: 0, y: 0, rx: 0, ry: 0 };
  const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
  const mix = (key: keyof Station): number => spline(a[key], b[key], c[key], d[key], at - i);
  return { z: mix('z'), y: mix('y'), rx: Math.max(0, mix('rx')), ry: Math.max(0, mix('ry')) };
}

function rounding(distance: number, share: number): number {
  if (share <= 0 || distance >= share) return 1;
  return Math.sqrt(Math.max(0, 1 - (1 - distance / share) ** 2));
}

/** A place on the loft's surface; `angle` runs from +x over the top (+y). */
export function loftPoint(
  stations: readonly Station[],
  options: Pick<LoftOptions, 'round' | 'relief'>,
  u: number,
  angle: number,
  out: Vector3,
): Vector3 {
  const s = stationAt(stations, u);
  const scale =
    rounding(u, options.round[0]) *
    rounding(1 - u, options.round[1]) *
    (options.relief?.(u, angle) ?? 1);
  return out.set(Math.cos(angle) * s.rx * scale, s.y + Math.sin(angle) * s.ry * scale, s.z);
}

/** Adds a closed body through the stations, which run towards −z. */
export function addLoft(mesh: SurfaceMesh, stations: readonly Station[], o: LoftOptions): void {
  // Rings crowd at the rounded ends, where the outline turns fastest.
  const ease = (u: number): number => (1 - Math.cos(u * Math.PI)) / 2;
  const forward = (stations[0]?.z ?? 0) < (stations[stations.length - 1]?.z ?? 0);
  mesh.grid(
    o.rings,
    o.sides,
    (u, v, out) => {
      const at = ease(u);
      const angle = v * Math.PI * 2;
      loftPoint(stations, o, at, angle, out);
      return o.look(at, angle);
    },
    { wrap: true, flip: forward },
  );
}
