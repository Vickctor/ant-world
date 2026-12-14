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
export const KIND_FLAT = 0;
export const KIND_STALK = 1;
/** Sample spacing along the way (mm). */
const SAMPLE_MM = 2;
/** The ants' way up the stalk ends this far below its top, under the flower head. */
const STALK_TOP_GAP_MM = 4;
/** The stalk part starts this high above the stalk's foot: level with the leaf's surface. */
const STALK_FOOT_MM = 1;

/**
 * The samples of a garden plant's way up for the ants (M1-07, ADR-0025; built apart from
 * `PlantStem` since M2-02b): from a point on the ground by the rosette, onto the tip of its
 * path leaf, along the leaf's midrib to the stalk, and up the flower stalk to below the flower
 * head. On flat parts (the ground, the leaf) each sample is the midline and its surface
 * normal, on the stalk its axis and radius. Built once, when the garden is laid out.
 */
export class PlantWay {
  /** Samples, and per sample: point (3), up (3; the stalk's are straight up), radius, kind. */
  readonly count: number;
  readonly points: Float64Array;
  readonly ups: Float64Array;
  readonly radii: Float64Array;
  readonly kinds: Uint8Array;
  /** Distance of each sample along the way (mm), and where the stalk part begins. */
  readonly along: Float64Array;
  readonly stalkStartMm: number;
  /** The leaf's side of the stalk (horizontal unit vector, world). */
  readonly leafX: number;
  readonly leafZ: number;
  readonly #plant: GardenPlant;
  readonly #baseY: number;
  readonly #cos: number;
  readonly #sin: number;
  readonly #points: number[] = [];
  readonly #ups: number[] = [];
  readonly #radii: number[] = [];
  readonly #kinds: number[] = [];
  readonly #normal = new Float32Array(3);

  /** `start`: the ground point the way begins at (a surface cell's anchor, mm). */
  constructor(
    plant: GardenPlant,
    shape: PlantShape,
    ground: PlantGround,
    baseY: number,
    start: { readonly x: number; readonly y: number; readonly z: number },
  ) {
    this.#plant = plant;
    this.#baseY = baseY;
    this.#cos = Math.cos(plant.yaw);
    this.#sin = Math.sin(plant.yaw);
    // The leaf's direction from the plant's centre, in the world.
    const leaf = shape.pathLeaf;
    const dir = this.#world(Math.cos(leaf.yaw), Math.sin(leaf.yaw), 0, []);
    const dx = (dir[0] ?? 0) - plant.x;
    const dz = (dir[2] ?? 0) - plant.z;
    const dl = Math.hypot(dx, dz) || 1;
    this.leafX = dx / dl;
    this.leafZ = dz / dl;

    this.#onGround(shape, ground, start);
    this.#alongLeaf(shape, ground);
    if (this.#upStalk(shape) < 2) {
      throw new RangeError(`The ${plant.kind}'s stalk is too short to climb`);
    }
    this.count = this.#kinds.length;
    this.points = Float64Array.from(this.#points);
    this.ups = Float64Array.from(this.#ups);
    this.radii = Float64Array.from(this.#radii);
    this.kinds = Uint8Array.from(this.#kinds);
    this.along = new Float64Array(this.count);
    this.stalkStartMm = this.#measure();
  }

  /** How far along the way the stalk's axis reaches height `y` (clamped to the stalk part). */
  alongAtHeight(y: number): number {
    let s = this.stalkStartMm;
    for (let i = 0; i + 1 < this.count; i++) {
      if (this.kinds[i] !== KIND_STALK) continue;
      const y0 = this.points[i * 3 + 1] ?? 0;
      const y1 = this.points[i * 3 + 4] ?? 0;
      const s0 = this.along[i] ?? 0;
      const s1 = this.along[i + 1] ?? s0;
      if (y1 <= y) {
        s = s1;
        continue;
      }
      if (y0 <= y) s = s0 + ((s1 - s0) * (y - y0)) / (y1 - y0 || 1);
      break;
    }
    return Math.min(this.along[this.count - 1] ?? 0, Math.max(this.stalkStartMm, s));
  }

  /** Model (x, y, z up) → world (x right, y up, z towards the camera): glTF's axes, then the yaw. */
  #world(bx: number, by: number, bz: number, out: number[]): number[] {
    const plant = this.#plant;
    out[0] = plant.x + bx * this.#cos - by * this.#sin;
    out[1] = this.#baseY + bz;
    out[2] = plant.z - bx * this.#sin - by * this.#cos;
    return out;
  }

  #push(p: ArrayLike<number>, up: ArrayLike<number>, radius: number, kind: number): void {
    this.#points.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
    this.#ups.push(up[0] ?? 0, up[1] ?? 1, up[2] ?? 0);
    this.#radii.push(radius);
    this.#kinds.push(kind);
  }

  /** 1. On the ground, from the start to below the leaf's tip. */
  #onGround(shape: PlantShape, ground: PlantGround, start: { x: number; z: number }): void {
    const leaf = shape.pathLeaf;
    const tipR = leaf.offsetMm + leaf.lengthMm;
    const tip = this.#world(tipR * Math.cos(leaf.yaw), tipR * Math.sin(leaf.yaw), 0, []);
    const tipX = tip[0] ?? 0;
    const tipZ = tip[2] ?? 0;
    const steps = Math.max(1, Math.ceil(Math.hypot(tipX - start.x, tipZ - start.z) / SAMPLE_MM));
    const normal = this.#normal;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const x = start.x + (tipX - start.x) * t;
      const z = start.z + (tipZ - start.z) * t;
      ground.normalAt(x, z, normal, 0);
      this.#push([x, ground.heightAt(x, z), z], normal, 0, KIND_FLAT);
    }
  }

  /**
   * 2. Along the leaf's midrib, tip to base, on its upper side (or the ground, where the
   * ground stands higher than the flat leaf model).
   */
  #alongLeaf(shape: PlantShape, ground: PlantGround): void {
    const leaf = shape.pathLeaf;
    const lx = Math.cos(leaf.yaw);
    const ly = Math.sin(leaf.yaw);
    const stalkR0 = shape.stalk.radiiMm[0] ?? 1;
    const tEnd = Math.max(0, (stalkR0 - leaf.offsetMm) / leaf.lengthMm);
    const leafSteps = Math.max(2, Math.ceil((leaf.lengthMm * (1 - tEnd)) / SAMPLE_MM));
    const [base, arch] = leaf.liftMm;
    const p: number[] = [];
    const normal = this.#normal;
    for (let k = 0; k <= leafSteps; k++) {
      const t = 1 - (1 - tEnd) * (k / leafSteps);
      const r = leaf.offsetMm + t * leaf.lengthMm;
      const top = base + arch * t * (1 - t) + leaf.thicknessMm;
      this.#world(r * lx, r * ly, top, p);
      const x = p[0] ?? 0;
      const z = p[2] ?? 0;
      const groundY = ground.heightAt(x, z);
      if (groundY > (p[1] ?? 0)) {
        ground.normalAt(x, z, normal, 0);
        this.#push([x, groundY, z], normal, 0, KIND_FLAT);
        continue;
      }
      // The midrib rises by `slope` per mm outwards: tilt the normal against it.
      const slope = (arch * (1 - 2 * t)) / leaf.lengthMm;
      const nl = Math.hypot(slope, 1);
      const up = [(-slope * this.leafX) / nl, 1 / nl, (-slope * this.leafZ) / nl];
      this.#push(p, up, 0, KIND_FLAT);
    }
  }

  /** 3. Up the flower stalk's axis, from level with the leaf to below the flower head. */
  #upStalk(shape: PlantShape): number {
    const stalk = shape.stalk;
    const axis = stalk.points.map((q) => this.#world(q[0], q[1], q[2], []));
    const footZ = (stalk.points[0]?.[2] ?? 0) + STALK_FOOT_MM;
    const topZ = (stalk.points.at(-1)?.[2] ?? 0) - STALK_TOP_GAP_MM;
    let samples = 0;
    for (let seg = 0; seg + 1 < axis.length; seg++) {
      samples += this.#upSegment(shape, axis, seg, footZ, topZ);
    }
    return samples;
  }

  /** The samples of stalk segment `seg` between the heights `footZ` and `topZ`; their count. */
  #upSegment(
    shape: PlantShape,
    axis: readonly number[][],
    seg: number,
    footZ: number,
    topZ: number,
  ): number {
    const stalk = shape.stalk;
    const a = axis[seg] ?? [];
    const b = axis[seg + 1] ?? [];
    const za = (stalk.points[seg]?.[2] ?? 0) as number;
    const zb = (stalk.points[seg + 1]?.[2] ?? 0) as number;
    const steps = Math.max(1, Math.ceil(distance(a, b) / SAMPLE_MM));
    let samples = 0;
    for (let k = 0; k <= steps; k++) {
      if (k === steps && seg + 2 < axis.length) continue;
      const t = k / steps;
      const z = za + (zb - za) * t;
      if (z < footZ || z > topZ) continue;
      this.#stalkSample(a, b, t, stalk.radiiMm, seg);
      samples++;
    }
    return samples;
  }

  #stalkSample(
    a: readonly number[],
    b: readonly number[],
    t: number,
    radii: readonly number[],
    seg: number,
  ): void {
    const ra = radii[seg] ?? 1;
    const rb = radii[seg + 1] ?? ra;
    this.#push(
      [
        (a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * t,
        (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * t,
        (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t,
      ],
      [0, 1, 0],
      ra + (rb - ra) * t,
      KIND_STALK,
    );
  }

  /** Fills `along`; returns where the stalk part begins. */
  #measure(): number {
    const p = this.points;
    const s = this.along;
    let stalkStart = 0;
    for (let i = 1; i < this.count; i++) {
      const o = i * 3;
      s[i] =
        (s[i - 1] ?? 0) +
        Math.hypot(
          (p[o] ?? 0) - (p[o - 3] ?? 0),
          (p[o + 1] ?? 0) - (p[o - 2] ?? 0),
          (p[o + 2] ?? 0) - (p[o - 1] ?? 0),
        );
      if (this.kinds[i] === KIND_STALK && this.kinds[i - 1] !== KIND_STALK) {
        stalkStart = s[i] ?? 0;
      }
    }
    return stalkStart;
  }
}

/** The distance between two points (mm). */
function distance(a: readonly number[], b: readonly number[]): number {
  return Math.hypot(
    (b[0] ?? 0) - (a[0] ?? 0),
    (b[1] ?? 0) - (a[1] ?? 0),
    (b[2] ?? 0) - (a[2] ?? 0),
  );
}
