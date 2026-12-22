import { Vector3 } from '../gfx/three';
import { dropOnto, groundNormal, type Side } from './stage';

/** A way point: (x, z) in the garden, (x, y) in the nest. */
export interface WayPoint {
  readonly side: Side;
  readonly at: readonly [number, number];
}

/** Where an ant stands on its path. */
export interface PathPlace {
  readonly position: Vector3;
  readonly normal: Vector3;
  readonly forward: Vector3;
  side: Side;
}

export function pathPlace(): PathPlace {
  const [position, normal, forward] = [new Vector3(), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  return { position, normal, forward, side: 'garden' };
}

const SAMPLE_MM = 0.5;
/** The normals are averaged this far each way, so a body does not rock on every crumb. */
const EVEN_SAMPLES = 4;

/** A walkway over both grounds, sampled every half mm once and then only read. */
export class AntPath {
  readonly length: number;
  readonly #points: Vector3[] = [];
  readonly #normals: Vector3[] = [];
  readonly #sides: Side[] = [];

  /** `lane` shifts the path to its right (mm), so the ants coming and going pass each other. */
  constructor(points: readonly WayPoint[], lane = 0) {
    for (let i = 1; i < points.length; i++) {
      const pick = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))];
      const [a, b, c, d] = [pick(i - 2), pick(i - 1), pick(i), pick(i + 1)];
      if (a && b && c && d) this.#span([a, b, c, d], lane);
    }
    this.#evenNormals();
    this.length = (this.#points.length - 1) * SAMPLE_MM;
  }

  /** Writes the place `distance` mm along the path; `back` walks it the other way. */
  at(distance: number, back: boolean, out: PathPlace): PathPlace {
    const last = this.#points.length - 1;
    const along = Math.min(last - 1e-4, Math.max(0, distance / SAMPLE_MM));
    const i = Math.floor(along);
    const [p, q] = [this.#points[i], this.#points[i + 1]];
    const [n, m] = [this.#normals[i], this.#normals[i + 1]];
    if (!p || !q || !n || !m) return out;
    out.position.lerpVectors(p, q, along - i);
    out.normal.lerpVectors(n, m, along - i).normalize();
    const ahead = this.#points[Math.min(last, i + 5)] ?? q;
    const behind = this.#points[Math.max(0, i - 4)] ?? p;
    out.forward.subVectors(ahead, behind);
    if (back) out.forward.negate();
    out.forward.addScaledVector(out.normal, -out.forward.dot(out.normal)).normalize();
    out.side = this.#sides[i] ?? 'garden';
    return out;
  }

  #span(points: readonly [WayPoint, WayPoint, WayPoint, WayPoint], lane: number): void {
    const [a, b, c, d] = points;
    // The step from one ground to the other is a straight hop over the edge.
    const before = a.side === b.side ? a : b;
    const after = d.side === c.side ? d : c;
    if (b.side !== c.side) return;
    const steps = Math.max(2, Math.ceil(Math.hypot(c.at[0] - b.at[0], c.at[1] - b.at[1]) * 4));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const spline = (axis: 0 | 1): number => {
        const [p, q, r, s] = [before.at[axis], b.at[axis], c.at[axis], after.at[axis]];
        const curve = (2 * p - 5 * q + 4 * r - s) * t + (3 * q - p - 3 * r + s) * t * t;
        return 0.5 * (2 * q + (r - p + curve) * t);
      };
      this.#walkTo(b.side, spline(0) + lane, spline(1));
    }
  }

  /** Adds evenly spaced samples up to a place on the ground. */
  #walkTo(side: Side, u: number, v: number): void {
    const target = side === 'garden' ? new Vector3(u, 0, v) : new Vector3(u, v, 0);
    dropOnto(side, target);
    if (this.#points.length === 0) this.#add(target, side);
    for (let guard = 0; guard < 400; guard++) {
      const from = this.#points[this.#points.length - 1];
      if (!from) return;
      const gap = from.distanceTo(target);
      if (gap < SAMPLE_MM) return;
      this.#add(from.clone().lerp(target, SAMPLE_MM / gap), side);
    }
  }

  #add(point: Vector3, side: Side): void {
    this.#points.push(point);
    this.#normals.push(groundNormal(side, point, new Vector3()));
    this.#sides.push(side);
  }

  #evenNormals(): void {
    const raw = this.#normals.map((n) => n.clone());
    this.#normals.forEach((normal, i) => {
      normal.set(0, 0, 0);
      for (let k = -EVEN_SAMPLES; k <= EVEN_SAMPLES; k++) {
        const near = raw[Math.min(raw.length - 1, Math.max(0, i + k))];
        if (near) normal.add(near);
      }
      normal.normalize();
    });
  }
}
