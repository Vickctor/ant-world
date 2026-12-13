import { writeQuaternionFromBasis } from '../core/basisQuaternion';
import type { GardenPlant } from './GardenBlueprint';

/**
 * What the ants climb on a kind of garden plant (content/blueprints/plantShapes.ts), in the
 * model's own millimetres (x and y on the ground, z up), before the plant is turned by its
 * yaw: one leaf of the rosette from its tip to the stalk, then the flower stalk.
 */
export interface PlantShape {
  readonly pathLeaf: {
    readonly yaw: number;
    readonly lengthMm: number;
    readonly offsetMm: number;
    readonly liftMm: readonly [number, number];
    readonly thicknessMm: number;
  };
  readonly stalk: {
    readonly points: readonly (readonly [number, number, number])[];
    readonly radiiMm: readonly number[];
  };
  /** Where the aphids sit, mm above the stalk's foot. */
  readonly aphidsMm: readonly [number, number];
}

/** The garden's ground, where the way up starts. */
export interface PlantGround {
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number, out: Float32Array, offset?: number): void;
}

/** Where the path leaf's tip lies in the garden (mm): the way up starts on the ground by it. */
export function pathLeafTip(plant: GardenPlant, shape: PlantShape): { x: number; z: number } {
  const leaf = shape.pathLeaf;
  const r = leaf.offsetMm + leaf.lengthMm;
  const bx = r * Math.cos(leaf.yaw);
  const by = r * Math.sin(leaf.yaw);
  const c = Math.cos(plant.yaw);
  const s = Math.sin(plant.yaw);
  return { x: plant.x + bx * c - by * s, z: plant.z - bx * s - by * c };
}

/** A point of the way up: the midline of a flat part, or the axis of the stalk. */
const KIND_FLAT = 0;
const KIND_STALK = 1;
/** Sample spacing along the way (mm). */
const SAMPLE_MM = 2;
/** The ants' way up the stalk ends this far below its top, under the flower head. */
const STALK_TOP_GAP_MM = 4;
/** The stalk part starts this high above the stalk's foot: level with the leaf's surface. */
const STALK_FOOT_MM = 1;
/** Over this much of the stalk an ant's up turns from the leaf's to the stalk's. */
const BEND_MM = 3;
/** How far across a flat part an ant may walk from its midline. */
const LATERAL_MAX_MM = 1.4;
/** Spacing of the aphids' seats along the stalk, and how far their order is shuffled. */
const SEAT_STEP_MM = 2.3;
const SEAT_SHUFFLE_MM = 4;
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
    const c = Math.cos(plant.yaw);
    const sn = Math.sin(plant.yaw);
    // Model (x, y, z up) → world (x right, y up, z towards the camera): glTF's axes, then the yaw.
    const world = (bx: number, by: number, bz: number, out: number[]): number[] => {
      out[0] = plant.x + bx * c - by * sn;
      out[1] = baseY + bz;
      out[2] = plant.z - bx * sn - by * c;
      return out;
    };
    const points: number[] = [];
    const ups: number[] = [];
    const radii: number[] = [];
    const kinds: number[] = [];
    const normal = new Float32Array(3);
    const push = (p: ArrayLike<number>, up: ArrayLike<number>, radius: number, kind: number) => {
      points.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
      ups.push(up[0] ?? 0, up[1] ?? 1, up[2] ?? 0);
      radii.push(radius);
      kinds.push(kind);
    };

    // The leaf's direction from the plant's centre, in the model and in the world.
    const leaf = shape.pathLeaf;
    const lx = Math.cos(leaf.yaw);
    const ly = Math.sin(leaf.yaw);
    const dir = world(lx, ly, 0, []);
    const dx = (dir[0] ?? 0) - plant.x;
    const dz = (dir[2] ?? 0) - plant.z;
    const dl = Math.hypot(dx, dz) || 1;
    this.#leafX = dx / dl;
    this.#leafZ = dz / dl;

    // 1. On the ground, from the start to below the leaf's tip.
    const tipR = leaf.offsetMm + leaf.lengthMm;
    const tip = world(tipR * lx, tipR * ly, 0, []);
    const groundSteps = Math.max(
      1,
      Math.ceil(Math.hypot((tip[0] ?? 0) - start.x, (tip[2] ?? 0) - start.z) / SAMPLE_MM),
    );
    for (let k = 0; k < groundSteps; k++) {
      const t = k / groundSteps;
      const x = start.x + ((tip[0] ?? 0) - start.x) * t;
      const z = start.z + ((tip[2] ?? 0) - start.z) * t;
      ground.normalAt(x, z, normal, 0);
      push([x, ground.heightAt(x, z), z], normal, 0, KIND_FLAT);
    }

    // 2. Along the leaf's midrib, tip to base, on its upper side (or the ground, where the
    // ground stands higher than the flat leaf model).
    const stalkR0 = shape.stalk.radiiMm[0] ?? 1;
    const tEnd = Math.max(0, (stalkR0 - leaf.offsetMm) / leaf.lengthMm);
    const leafSteps = Math.max(2, Math.ceil((leaf.lengthMm * (1 - tEnd)) / SAMPLE_MM));
    const [base, arch] = leaf.liftMm;
    const p: number[] = [];
    for (let k = 0; k <= leafSteps; k++) {
      const t = 1 - (1 - tEnd) * (k / leafSteps);
      const r = leaf.offsetMm + t * leaf.lengthMm;
      const top = base + arch * t * (1 - t) + leaf.thicknessMm;
      world(r * lx, r * ly, top, p);
      const x = p[0] ?? 0;
      const z = p[2] ?? 0;
      const groundY = ground.heightAt(x, z);
      if (groundY > (p[1] ?? 0)) {
        ground.normalAt(x, z, normal, 0);
        push([x, groundY, z], normal, 0, KIND_FLAT);
        continue;
      }
      // The midrib rises by `slope` per mm outwards: tilt the normal against it.
      const slope = (arch * (1 - 2 * t)) / leaf.lengthMm;
      const nl = Math.hypot(slope, 1);
      push(p, [(-slope * this.#leafX) / nl, 1 / nl, (-slope * this.#leafZ) / nl], 0, KIND_FLAT);
    }

    // 3. Up the flower stalk's axis, from level with the leaf to below the flower head.
    const axis = shape.stalk.points.map((q) => world(q[0], q[1], q[2], []));
    const stalkRadii = shape.stalk.radiiMm;
    const footZ = (shape.stalk.points[0]?.[2] ?? 0) + STALK_FOOT_MM;
    const topZ = (shape.stalk.points.at(-1)?.[2] ?? 0) - STALK_TOP_GAP_MM;
    const stalkUp = [0, 1, 0];
    let stalkSamples = 0;
    for (let seg = 0; seg + 1 < axis.length; seg++) {
      const a = axis[seg] ?? [];
      const b = axis[seg + 1] ?? [];
      const za = (shape.stalk.points[seg]?.[2] ?? 0) as number;
      const zb = (shape.stalk.points[seg + 1]?.[2] ?? 0) as number;
      const length = Math.hypot(
        (b[0] ?? 0) - (a[0] ?? 0),
        (b[1] ?? 0) - (a[1] ?? 0),
        (b[2] ?? 0) - (a[2] ?? 0),
      );
      const steps = Math.max(1, Math.ceil(length / SAMPLE_MM));
      for (let k = 0; k <= steps; k++) {
        if (k === steps && seg + 2 < axis.length) continue;
        const t = k / steps;
        const z = za + (zb - za) * t;
        if (z < footZ || z > topZ) continue;
        const ra = stalkRadii[seg] ?? 1;
        const rb = stalkRadii[seg + 1] ?? ra;
        push(
          [
            (a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * t,
            (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * t,
            (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t,
          ],
          stalkUp,
          ra + (rb - ra) * t,
          KIND_STALK,
        );
        stalkSamples++;
      }
    }
    if (stalkSamples < 2) throw new RangeError(`The ${plant.kind}'s stalk is too short to climb`);

    this.#count = kinds.length;
    this.#p = Float64Array.from(points);
    this.#up = Float64Array.from(ups);
    this.#radius = Float64Array.from(radii);
    this.#kind = Uint8Array.from(kinds);
    this.#s = new Float64Array(this.#count);
    let stalkStart = 0;
    for (let i = 1; i < this.#count; i++) {
      const o = i * 3;
      this.#s[i] =
        (this.#s[i - 1] ?? 0) +
        Math.hypot(
          (this.#p[o] ?? 0) - (this.#p[o - 3] ?? 0),
          (this.#p[o + 1] ?? 0) - (this.#p[o - 2] ?? 0),
          (this.#p[o + 2] ?? 0) - (this.#p[o - 1] ?? 0),
        );
      if (this.#kind[i] === KIND_STALK && this.#kind[i - 1] !== KIND_STALK) {
        stalkStart = this.#s[i] ?? 0;
      }
    }
    this.lengthMm = this.#s[this.#count - 1] ?? 0;
    this.stalkStartMm = stalkStart;
    const [from, to] = shape.aphidsMm;
    this.aphidsFromMm = this.#alongAtHeight(baseY + from);
    this.aphidsToMm = this.#alongAtHeight(baseY + to);

    // The aphids' seats: rows up the stalk, four around between the ants' lanes; the
    // colony fills them from below the flower head downwards, a little unevenly.
    const rows = Math.max(1, Math.floor((this.aphidsToMm - this.aphidsFromMm) / SEAT_STEP_MM));
    const seats: { s: number; angle: number; headUp: number; order: number }[] = [];
    for (let row = 0; row <= rows; row++) {
      for (let k = 0; k < 4; k++) {
        const id = row * 4 + k;
        const s = this.aphidsToMm - row * SEAT_STEP_MM + (unit(id, 1) - 0.5) * 0.8;
        seats.push({
          s: Math.max(this.aphidsFromMm, Math.min(this.aphidsToMm, s)),
          angle: (k * Math.PI) / 2 + (unit(id, 2) - 0.5) * 0.5,
          headUp: unit(id, 3) < 0.35 ? 1 : 0,
          order: row * SEAT_STEP_MM + unit(id, 4) * SEAT_SHUFFLE_MM,
        });
      }
    }
    seats.sort((a, b) => a.order - b.order);
    this.#seatS = Float64Array.from(seats, (seat) => seat.s);
    this.#seatAngle = Float64Array.from(seats, (seat) => seat.angle);
    this.#seatHeadUp = Uint8Array.from(seats, (seat) => seat.headUp);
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
    // The nearest segment of the midline or axis.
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
    const s = (this.#s[best] ?? 0) + ((this.#s[best + 1] ?? 0) - (this.#s[best] ?? 0)) * bestU;
    this.#interpolate(best, bestU);
    const a = this.#a;
    if (!this.#stalkSegment(best)) {
      // Flat: keep its place across the midline, within reach of it.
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
      return;
    }
    // On the stalk: out from the axis, at its radius.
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
    const a = this.#a;
    const p = this.#p;
    const o = i * 3;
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
    if (this.#stalkSegment(i)) {
      a[3] = (this.#radius[i] ?? 0) + ((this.#radius[i + 1] ?? 0) - (this.#radius[i] ?? 0)) * u;
      return;
    }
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

  /** How far along the way the stalk's axis reaches height `y` (clamped to the stalk part). */
  #alongAtHeight(y: number): number {
    let s = this.stalkStartMm;
    for (let i = 0; i + 1 < this.#count; i++) {
      if (this.#kind[i] !== KIND_STALK) continue;
      const y0 = this.#p[i * 3 + 1] ?? 0;
      const y1 = this.#p[i * 3 + 4] ?? 0;
      const s0 = this.#s[i] ?? 0;
      const s1 = this.#s[i + 1] ?? s0;
      if (y1 <= y) {
        s = s1;
        continue;
      }
      if (y0 <= y) s = s0 + ((s1 - s0) * (y - y0)) / (y1 - y0 || 1);
      break;
    }
    return Math.min(this.lengthMm, Math.max(this.stalkStartMm, s));
  }
}

/** A stable pseudo-random number in [0, 1) from an integer and a salt. */
function unit(id: number, salt: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
