import { writeQuaternionFromBasis } from '../core/basisQuaternion';
import { layAphidSeats } from './aphidSeats';
import type { GardenPlant } from './GardenBlueprint';
import { KIND_STALK, type PlantGround, type PlantShape, PlantWay } from './PlantWay';

/** Over this much of the stalk an ant's up turns from the leaf's to the stalk's. */
const BEND_MM = 3;
/** How far across a flat part an ant may walk from its midline. */
const LATERAL_MAX_MM = 1.4;
/** Floats of an aphid seat: position, then orientation quaternion. */
export const APHID_SEAT_FLOATS = 7;

/**
 * A garden plant's way up for the ants (M1-07, ADR-0025): from a point on the ground by the
 * rosette, onto the tip of its path leaf, along the leaf's midrib to the stalk, and up the
 * flower stalk to below the flower head, where the aphids live. Built from the plant's shape
 * in the blueprint's place and yaw, on the same ground as the drawn model.
 *
 * The way is a polyline of samples: on flat parts (the ground, the leaf) the midline and its
 * surface normal, on the stalk its axis and radius. `PlantNav` lays its cells on it, and
 * `conform` keeps an ant on its surface between them.
 */
export class PlantStem {
  readonly plant: GardenPlant;
  /** The model's base height: the lowest ground under the rosette's middle. */
  readonly baseY: number;
  /** Length of the whole way (mm). */
  readonly lengthMm: number;
  /** Where along the way the stalk begins (mm). */
  readonly stalkStartMm: number;
  /** Where along the way the aphids' part of the stalk begins and ends (mm). */
  readonly aphidsFromMm: number;
  readonly aphidsToMm: number;
  readonly #count: number;
  readonly #p: Float64Array;
  readonly #up: Float64Array;
  readonly #radius: Float64Array;
  readonly #s: Float64Array;
  readonly #kind: Uint8Array;
  /** The leaf's side of the stalk (horizontal unit vector, world). */
  readonly #leafX: number;
  readonly #leafZ: number;
  readonly #seatS: Float64Array;
  readonly #seatAngle: Float64Array;
  readonly #seatHeadUp: Uint8Array;
  readonly #a = new Float64Array(8);

  /** `start`: the ground point the way begins at (a surface cell's anchor, mm). */
  constructor(
    plant: GardenPlant,
    shape: PlantShape,
    ground: PlantGround,
    baseY: number,
    start: { readonly x: number; readonly y: number; readonly z: number },
  ) {
    this.plant = plant;
    this.baseY = baseY;
    const way = new PlantWay(plant, shape, ground, baseY, start);
    this.#leafX = way.leafX;
    this.#leafZ = way.leafZ;
    this.#count = way.count;
    this.#p = way.points;
    this.#up = way.ups;
    this.#radius = way.radii;
    this.#kind = way.kinds;
    this.#s = way.along;
    this.lengthMm = this.#s[this.#count - 1] ?? 0;
    this.stalkStartMm = way.stalkStartMm;
    const [from, to] = shape.aphidsMm;
    this.aphidsFromMm = way.alongAtHeight(baseY + from);
    this.aphidsToMm = way.alongAtHeight(baseY + to);
    const seats = layAphidSeats(this.aphidsFromMm, this.aphidsToMm);
    this.#seatS = seats.s;
    this.#seatAngle = seats.angle;
    this.#seatHeadUp = seats.headUp;
  }

  /** How many aphids the stalk has seats for. */
  get seatCount(): number {
    return this.#seatS.length;
  }

  /** Whether the way at `s` (mm along it) is on the stalk. */
  onStalk(s: number): boolean {
    return s >= this.stalkStartMm;
  }

  /**
   * A point of the plant's surface: `s` mm along the way, and across it `lateral` (a flat
   * part: mm to the side of the midline) or `angle` (the stalk: radians around it, 0 on the
   * leaf's side). Writes position and up (6 floats) to `out[offset..]`.
   */
  surfacePoint(s: number, across: number, out: Float32Array, offset: number): void {
    const a = this.#at(s);
    if (a < 0) {
      this.#flatPoint(across, out, offset);
    } else {
      this.#stalkPoint(Math.cos(across), Math.sin(across), s, out, offset);
    }
  }

  /**
   * Moves the point `pos[offset..]` onto the plant's surface (the nearest part of the way)
   * and writes the surface's up there to `up[upOffset..]`. Allocates nothing.
   */
  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): void {
    const x = pos[offset] ?? 0;
    const y = pos[offset + 1] ?? 0;
    const z = pos[offset + 2] ?? 0;
    const best = this.#nearestSegment(x, y, z);
    const bestU = this.#nearestU;
    const s = (this.#s[best] ?? 0) + ((this.#s[best + 1] ?? 0) - (this.#s[best] ?? 0)) * bestU;
    this.#interpolate(best, bestU);
    if (!this.#stalkSegment(best)) {
      this.#keepOnFlat(best, x, z, pos, offset, up, upOffset);
      return;
    }
    // On the stalk: out from the axis, at its radius.
    const a = this.#a;
    const tx = a[6] ?? 0;
    const ty = a[7] ?? 1;
    const tz = this.#tangentZ;
    let rx = x - (a[0] ?? 0);
    let ry = y - (a[1] ?? 0);
    let rz = z - (a[2] ?? 0);
    const along = rx * tx + ry * ty + rz * tz;
    rx -= along * tx;
    ry -= along * ty;
    rz -= along * tz;
    const rl = Math.hypot(rx, ry, rz);
    if (rl < 1e-6) {
      rx = this.#leafX;
      ry = 0;
      rz = this.#leafZ;
    } else {
      rx /= rl;
      ry /= rl;
      rz /= rl;
    }
    this.#placeOnStalk(rx, ry, rz, s, pos, offset, up, upOffset);
  }

  /**
   * Seat `k` of the aphids (k < seatCount, in the order the colony fills them): position and
   * orientation (APHID_SEAT_FLOATS) into `out[offset..]`. The aphid's back faces away from
   * the stalk; most hang head down.
   */
  aphidSeat(k: number, out: Float32Array, offset: number): void {
    const s = this.#seatS[k] ?? this.aphidsFromMm;
    const angle = this.#seatAngle[k] ?? 0;
    this.#at(s);
    this.#stalkPoint(Math.cos(angle), Math.sin(angle), Number.POSITIVE_INFINITY, out, offset);
    const ux = out[offset + 3] ?? 0;
    const uy = out[offset + 4] ?? 1;
    const uz = out[offset + 5] ?? 0;
    const sign = this.#seatHeadUp[k] === 1 ? 1 : -1;
    const fx = (this.#a[6] ?? 0) * sign;
    const fy = (this.#a[7] ?? 1) * sign;
    const fz = this.#tangentZ * sign;
    // Left = up × forward.
    const lx = uy * fz - uz * fy;
    const ly = uz * fx - ux * fz;
    const lz = ux * fy - uy * fx;
    writeQuaternionFromBasis(out, offset + 3, lx, ly, lz, ux, uy, uz, fx, fy, fz);
  }

  /** The height of the stalk's axis `s` mm along the way, above the plant's base. */
  heightAt(s: number): number {
    this.#at(s);
    return (this.#a[1] ?? 0) - this.baseY;
  }

  // --- the way ------------------------------------------------------------------------------

  #tangentZ = 0;
  /** Where along the segment `#nearestSegment` found lies the nearest point (0..1). */
  #nearestU = 0;

  /** The segment of the midline or axis nearest to (x, y, z); its `u` into `#nearestU`. */
  #nearestSegment(x: number, y: number, z: number): number {
    let best = 0;
    let bestU = 0;
    let bestD = Number.POSITIVE_INFINITY;
    const p = this.#p;
    for (let i = 0; i + 1 < this.#count; i++) {
      const o = i * 3;
      const ax = p[o] ?? 0;
      const ay = p[o + 1] ?? 0;
      const az = p[o + 2] ?? 0;
      const vx = (p[o + 3] ?? 0) - ax;
      const vy = (p[o + 4] ?? 0) - ay;
      const vz = (p[o + 5] ?? 0) - az;
      const length2 = vx * vx + vy * vy + vz * vz;
      let u = length2 > 0 ? ((x - ax) * vx + (y - ay) * vy + (z - az) * vz) / length2 : 0;
      u = Math.max(0, Math.min(1, u));
      const ex = ax + vx * u - x;
      const ey = ay + vy * u - y;
      const ez = az + vz * u - z;
      const d = ex * ex + ey * ey + ez * ez;
      if (d < bestD) {
        bestD = d;
        best = i;
        bestU = u;
      }
    }
    this.#nearestU = bestU;
    return best;
  }

  /** Flat segment `best` (in the scratch): keeps the point's place across the midline. */
  #keepOnFlat(
    best: number,
    x: number,
    z: number,
    pos: Float32Array,
    offset: number,
    up: Float32Array,
    upOffset: number,
  ): void {
    const a = this.#a;
    const p = this.#p;
    const tx = (p[best * 3 + 3] ?? 0) - (p[best * 3] ?? 0);
    const tz = (p[best * 3 + 5] ?? 0) - (p[best * 3 + 2] ?? 0);
    const tl = Math.hypot(tx, tz) || 1;
    const sx = -tz / tl;
    const sz = tx / tl;
    const lateral = Math.max(
      -LATERAL_MAX_MM,
      Math.min(LATERAL_MAX_MM, (x - (a[0] ?? 0)) * sx + (z - (a[2] ?? 0)) * sz),
    );
    pos[offset] = (a[0] ?? 0) + sx * lateral;
    pos[offset + 1] = a[1] ?? 0;
    pos[offset + 2] = (a[2] ?? 0) + sz * lateral;
    up[upOffset] = a[3] ?? 0;
    up[upOffset + 1] = a[4] ?? 1;
    up[upOffset + 2] = a[5] ?? 0;
  }

  /**
   * Interpolates the way at `s` into the scratch (point, up or radius, tangent); returns −1
   * on a flat part, or the stalk's radius there.
   */
  #at(s: number): number {
    const last = this.#count - 1;
    let i = 0;
    while (i < last - 1 && (this.#s[i + 1] ?? 0) < s) i++;
    const s0 = this.#s[i] ?? 0;
    const s1 = this.#s[i + 1] ?? s0;
    const u = s1 > s0 ? Math.max(0, Math.min(1, (s - s0) / (s1 - s0))) : 0;
    this.#interpolate(i, u);
    return this.#stalkSegment(i) ? (this.#a[3] ?? 0) : -1;
  }

  /** Whether segment `i` runs along the stalk (the step from the leaf onto it is flat). */
  #stalkSegment(i: number): boolean {
    return this.#kind[i] === KIND_STALK && this.#kind[i + 1] === KIND_STALK;
  }

  /** The way at `u` of segment `i` into the scratch: point; up (flat) or radius; tangent. */
  #interpolate(i: number, u: number): void {
    const o = i * 3;
    this.#pointAndTangent(o, u);
    if (this.#stalkSegment(i)) {
      const a = this.#a;
      a[3] = (this.#radius[i] ?? 0) + ((this.#radius[i + 1] ?? 0) - (this.#radius[i] ?? 0)) * u;
      return;
    }
    this.#upAt(o, u);
  }

  /** The point at `u` of the segment from sample `o / 3`, and its unit tangent, into the scratch. */
  #pointAndTangent(o: number, u: number): void {
    const a = this.#a;
    const p = this.#p;
    for (let k = 0; k < 3; k++) {
      a[k] = (p[o + k] ?? 0) + ((p[o + 3 + k] ?? 0) - (p[o + k] ?? 0)) * u;
    }
    const tx = (p[o + 3] ?? 0) - (p[o] ?? 0);
    const ty = (p[o + 4] ?? 0) - (p[o + 1] ?? 0);
    const tz = (p[o + 5] ?? 0) - (p[o + 2] ?? 0);
    const tl = Math.hypot(tx, ty, tz) || 1;
    a[6] = tx / tl;
    a[7] = ty / tl;
    this.#tangentZ = tz / tl;
  }

  /** A flat segment's up at `u` of the segment from sample `o / 3`, into the scratch. */
  #upAt(o: number, u: number): void {
    const a = this.#a;
    const n = this.#up;
    const ux = (n[o] ?? 0) + ((n[o + 3] ?? 0) - (n[o] ?? 0)) * u;
    const uy = (n[o + 1] ?? 1) + ((n[o + 4] ?? 1) - (n[o + 1] ?? 1)) * u;
    const uz = (n[o + 2] ?? 0) + ((n[o + 5] ?? 0) - (n[o + 2] ?? 0)) * u;
    const ul = Math.hypot(ux, uy, uz) || 1;
    a[3] = ux / ul;
    a[4] = uy / ul;
    a[5] = uz / ul;
  }

  /** The flat point in the scratch, `lateral` mm to the side, into `out`. */
  #flatPoint(lateral: number, out: Float32Array, offset: number): void {
    const a = this.#a;
    const tx = a[6] ?? 0;
    const tz = this.#tangentZ;
    const tl = Math.hypot(tx, tz) || 1;
    const l = Math.max(-LATERAL_MAX_MM, Math.min(LATERAL_MAX_MM, lateral));
    out[offset] = (a[0] ?? 0) + (-tz / tl) * l;
    out[offset + 1] = a[1] ?? 0;
    out[offset + 2] = (a[2] ?? 0) + (tx / tl) * l;
    out[offset + 3] = a[3] ?? 0;
    out[offset + 4] = a[4] ?? 1;
    out[offset + 5] = a[5] ?? 0;
  }

  /** The stalk point in the scratch at (cos, sin) around it, from the leaf's side, into `out`. */
  #stalkPoint(cos: number, sin: number, s: number, out: Float32Array, offset: number): void {
    const a = this.#a;
    const tx = a[6] ?? 0;
    const ty = a[7] ?? 1;
    const tz = this.#tangentZ;
    // e1: the leaf's side, across the axis; e2 = tangent × e1 (towards a positive lateral).
    let e1x = this.#leafX;
    let e1y = 0;
    let e1z = this.#leafZ;
    const along = e1x * tx + e1z * tz;
    e1x -= along * tx;
    e1y -= along * ty;
    e1z -= along * tz;
    const el = Math.hypot(e1x, e1y, e1z) || 1;
    e1x /= el;
    e1y /= el;
    e1z /= el;
    const e2x = ty * e1z - tz * e1y;
    const e2y = tz * e1x - tx * e1z;
    const e2z = tx * e1y - ty * e1x;
    const rx = e1x * cos + e2x * sin;
    const ry = e1y * cos + e2y * sin;
    const rz = e1z * cos + e2z * sin;
    this.#placeOnStalk(rx, ry, rz, s, out, offset, out, offset + 3);
  }

  /** On the stalk at the scratch's axis point, out along the unit `r`; up eases in at its foot. */
  #placeOnStalk(
    rx: number,
    ry: number,
    rz: number,
    s: number,
    pos: Float32Array,
    offset: number,
    up: Float32Array,
    upOffset: number,
  ): void {
    const a = this.#a;
    const radius = a[3] ?? 0;
    pos[offset] = (a[0] ?? 0) + rx * radius;
    pos[offset + 1] = (a[1] ?? 0) + ry * radius;
    pos[offset + 2] = (a[2] ?? 0) + rz * radius;
    const w = Math.max(0, Math.min(1, (s - this.stalkStartMm) / BEND_MM));
    const ux = rx * w;
    const uy = ry * w + (1 - w);
    const uz = rz * w;
    const ul = Math.hypot(ux, uy, uz) || 1;
    up[upOffset] = ux / ul;
    up[upOffset + 1] = uy / ul;
    up[upOffset + 2] = uz / ul;
  }
}
