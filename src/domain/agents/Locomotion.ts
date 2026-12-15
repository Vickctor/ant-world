import { ANCHOR_FLOATS, type NavGraph } from '../nav/NavGraph';
import type { Occupancy } from '../nav/Occupancy';
import type { RegionId } from '../world/Region';
import { writeAntPose } from './antPose';

/** Turning speed of the body, rad/s: corners of the cell path become smooth turns. */
const TURN_RATE = 7;
/** How fast the up direction follows the surface on voxel ground (1/s). */
const UP_RATE = 9;
/** Floats of an ant's saved pose: position, up, forward, direction of travel, target anchor. */
export const POSE_STATE_FLOATS = 12 + ANCHOR_FLOATS;

/**
 * How ants move (docs/ARCHITECTURE.md "Navigáció"): each ant walks straight from its
 * current cell's anchor to its target cell's anchor, at its own speed; on continuous
 * ground it follows the ground on the way. The body turns towards the direction of travel
 * at a limited rate and its up direction follows the surface, so floor → wall → ceiling
 * and the cell path's corners read as smooth motion. Structure of arrays; nothing is
 * allocated per tick.
 *
 * With an `Occupancy` (M1-11) every ant counts in one cell: the one it walks to, or the one
 * it stands on. Targets change only through `setTarget` and `clearTarget`, which keep it.
 */
/** A step that brings an ant less than this share of its length nearer is a step back. */
const STUCK_SHARE = 0.1;

export class Locomotion {
  /** Ants now; grows with the colony (M2-01), up to `capacity`. */
  count: number;
  readonly capacity: number;
  readonly region: Uint8Array;
  /** The last cell reached. */
  readonly cell: Int32Array;
  /** The cell walked to, or −1. */
  readonly target: Int32Array;
  /** mm/s. */
  readonly speed: Float32Array;
  readonly #graphs: readonly NavGraph[];
  readonly #pos: Float32Array;
  readonly #up: Float32Array;
  readonly #forward: Float32Array;
  readonly #travel: Float32Array;
  readonly #goalAnchor: Float32Array;
  readonly #scratch = new Float32Array(ANCHOR_FLOATS);
  readonly #occupancy: Occupancy | null;
  /** The cell each ant counts in (−1: none yet), and its region. */
  readonly #countedCell: Int32Array;
  readonly #countedRegion: Uint8Array;

  /** `capacity`: room for the colony to grow into (M2-01); at least `count`. */
  constructor(
    count: number,
    graphs: readonly NavGraph[],
    occupancy: Occupancy | null = null,
    capacity = count,
  ) {
    this.count = count;
    this.capacity = Math.max(count, capacity);
    count = this.capacity;
    this.#graphs = graphs;
    this.#occupancy = occupancy;
    this.#countedCell = new Int32Array(count).fill(-1);
    this.#countedRegion = new Uint8Array(count);
    this.region = new Uint8Array(count);
    this.cell = new Int32Array(count).fill(-1);
    this.target = new Int32Array(count).fill(-1);
    this.speed = new Float32Array(count);
    this.#pos = new Float32Array(count * 3);
    this.#up = new Float32Array(count * 3);
    this.#forward = new Float32Array(count * 3);
    this.#travel = new Float32Array(count * 3);
    this.#goalAnchor = new Float32Array(count * ANCHOR_FLOATS);
  }

  /** Puts ant `i` on `cell`, facing `heading` (radians around its up) as far as it can. */
  place(i: number, region: RegionId, cell: number, heading: number): void {
    this.region[i] = region;
    this.cell[i] = cell;
    this.target[i] = -1;
    this.#count(i, region, cell);
    const a = this.#scratch;
    this.#graph(region).anchor(cell, a, 0);
    const o = i * 3;
    for (let k = 0; k < 3; k++) {
      this.#pos[o + k] = a[k] ?? 0;
      this.#up[o + k] = a[3 + k] ?? 0;
    }
    // A tangent: the heading turned in the plane across the up direction.
    const ux = a[3] ?? 0;
    const uy = a[4] ?? 1;
    const uz = a[5] ?? 0;
    const tx = Math.cos(heading);
    const tz = Math.sin(heading);
    // Pick a reference that is not parallel to up, project it onto the tangent plane.
    const rx = Math.abs(uy) > 0.7 ? tx : 0;
    const ry = Math.abs(uy) > 0.7 ? 0 : tx;
    const rz = tz;
    const along = rx * ux + ry * uy + rz * uz;
    this.#setForward(o, rx - along * ux, ry - along * uy, rz - along * uz);
  }

  /** Moves ant `i` to `cell` of another region at once (through a portal). */
  teleport(i: number, region: RegionId, cell: number): void {
    const o = i * 3;
    const fx = this.#forward[o] ?? 1;
    const fz = this.#forward[o + 2] ?? 0;
    this.place(i, region, cell, Math.atan2(fz, fx));
  }

  hasTarget(i: number): boolean {
    return (this.target[i] ?? -1) >= 0;
  }

  setTarget(i: number, cell: number): void {
    this.target[i] = cell;
    const region = (this.region[i] ?? 0) as RegionId;
    this.#graph(region).anchor(cell, this.#goalAnchor, i * ANCHOR_FLOATS);
    this.#count(i, region, cell);
  }

  /** Ant `i` stops where it is: it counts in its own cell again. */
  clearTarget(i: number): void {
    this.target[i] = -1;
    this.#count(i, (this.region[i] ?? 0) as RegionId, this.cell[i] ?? -1);
  }

  /**
   * How far (x, y, z) lies to ant `i`'s right (mm, negative: to its left): to keep right in
   * a crowd (M1-11).
   */
  rightOf(i: number, x: number, y: number, z: number): number {
    const o = i * 3;
    const ux = this.#up[o] ?? 0;
    const uy = this.#up[o + 1] ?? 1;
    const uz = this.#up[o + 2] ?? 0;
    const fx = this.#forward[o] ?? 1;
    const fy = this.#forward[o + 1] ?? 0;
    const fz = this.#forward[o + 2] ?? 0;
    // Right = forward × up.
    const rx = fy * uz - fz * uy;
    const ry = fz * ux - fx * uz;
    const rz = fx * uy - fy * ux;
    return (
      (x - (this.#pos[o] ?? 0)) * rx +
      (y - (this.#pos[o + 1] ?? 0)) * ry +
      (z - (this.#pos[o + 2] ?? 0)) * rz
    );
  }

  /**
   * Walks ant `i` to the point (x, z) of continuous ground, which becomes part of `cell` (a
   * place at the edge of a piece of food). On voxel ground it walks to the cell's anchor.
   */
  aimAt(i: number, cell: number, x: number, z: number): void {
    this.setTarget(i, cell);
    const g = i * ANCHOR_FLOATS;
    const a = this.#scratch;
    a[0] = x;
    a[1] = this.#goalAnchor[g + 1] ?? 0;
    a[2] = z;
    if (this.#graph(this.region[i] ?? 0).conform(a, 0, a, 3)) {
      for (let k = 0; k < ANCHOR_FLOATS; k++) this.#goalAnchor[g + k] = a[k] ?? 0;
    }
  }

  /** Lets ant `i` turn towards (x, z) while it stands (at work). */
  face(i: number, x: number, z: number): void {
    const o = i * 3;
    const dx = x - (this.#pos[o] ?? 0);
    const dz = z - (this.#pos[o + 2] ?? 0);
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) return;
    this.#travel[o] = dx / length;
    this.#travel[o + 1] = 0;
    this.#travel[o + 2] = dz / length;
  }

  /**
   * Walks ant `i` up to `budgetMm` towards its target. Returns the distance left over: more
   * than zero when it reached the target (which then becomes its cell) on the way.
   */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  move(i: number, budgetMm: number): number {
    const target = this.target[i] ?? -1;
    if (target < 0 || budgetMm <= 0) {
      return budgetMm;
    }
    const o = i * 3;
    const g = i * ANCHOR_FLOATS;
    const pos = this.#pos;
    const dx = (this.#goalAnchor[g] ?? 0) - (pos[o] ?? 0);
    const dy = (this.#goalAnchor[g + 1] ?? 0) - (pos[o + 1] ?? 0);
    const dz = (this.#goalAnchor[g + 2] ?? 0) - (pos[o + 2] ?? 0);
    const length = Math.hypot(dx, dy, dz);
    if (length > 1e-6) {
      this.#travel[o] = dx / length;
      this.#travel[o + 1] = dy / length;
      this.#travel[o + 2] = dz / length;
    }
    const graph = this.#graph(this.region[i] ?? 0);
    if (length <= budgetMm) return this.#arrive(i, budgetMm - length);
    const t = budgetMm / length;
    pos[o] = (pos[o] ?? 0) + dx * t;
    pos[o + 1] = (pos[o + 1] ?? 0) + dy * t;
    pos[o + 2] = (pos[o + 2] ?? 0) + dz * t;
    graph.conform(pos, o, this.#up, o);
    // Where the surface bends (a plant's foot, where the rosette meets the stalk), keeping to it
    // can take a short step back to where it began; then the ant steps onto the next cell.
    const left = Math.hypot(
      (this.#goalAnchor[g] ?? 0) - (pos[o] ?? 0),
      (this.#goalAnchor[g + 1] ?? 0) - (pos[o + 1] ?? 0),
      (this.#goalAnchor[g + 2] ?? 0) - (pos[o + 2] ?? 0),
    );
    return left < length - budgetMm * STUCK_SHARE ? 0 : this.#arrive(i, 0);
  }

  /** Ant `i` reaches its target cell with `budgetMm` left. */
  #arrive(i: number, budgetMm: number): number {
    const o = i * 3;
    const g = i * ANCHOR_FLOATS;
    const pos = this.#pos;
    pos[o] = this.#goalAnchor[g] ?? 0;
    pos[o + 1] = this.#goalAnchor[g + 1] ?? 0;
    pos[o + 2] = this.#goalAnchor[g + 2] ?? 0;
    this.cell[i] = this.target[i] ?? -1;
    this.target[i] = -1;
    this.#graph(this.region[i] ?? 0).conform(pos, o, this.#up, o);
    return budgetMm;
  }

  /**
   * Turns the body for `dtS` seconds: up towards the surface ahead (on voxel ground; the
   * ground sets it on the surface), forward towards the direction of travel.
   */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
  orient(i: number, dtS: number, moving: boolean): void {
    const o = i * 3;
    const up = this.#up;
    if (this.#graph(this.region[i] ?? 0).conform(this.#pos, o, up, o) === false) {
      const g = (this.target[i] ?? -1) >= 0 ? i * ANCHOR_FLOATS : -1;
      if (g >= 0) {
        const t = Math.min(1, UP_RATE * dtS);
        const ux = (up[o] ?? 0) + ((this.#goalAnchor[g + 3] ?? 0) - (up[o] ?? 0)) * t;
        const uy = (up[o + 1] ?? 0) + ((this.#goalAnchor[g + 4] ?? 0) - (up[o + 1] ?? 0)) * t;
        const uz = (up[o + 2] ?? 0) + ((this.#goalAnchor[g + 5] ?? 0) - (up[o + 2] ?? 0)) * t;
        const length = Math.hypot(ux, uy, uz) || 1;
        up[o] = ux / length;
        up[o + 1] = uy / length;
        up[o + 2] = uz / length;
      }
    }
    const ux = up[o] ?? 0;
    const uy = up[o + 1] ?? 1;
    const uz = up[o + 2] ?? 0;

    // Current forward, kept in the plane across up.
    let fx = this.#forward[o] ?? 1;
    let fy = this.#forward[o + 1] ?? 0;
    let fz = this.#forward[o + 2] ?? 0;
    let along = fx * ux + fy * uy + fz * uz;
    fx -= along * ux;
    fy -= along * uy;
    fz -= along * uz;
    if (moving) {
      let wx = this.#travel[o] ?? 0;
      let wy = this.#travel[o + 1] ?? 0;
      let wz = this.#travel[o + 2] ?? 0;
      along = wx * ux + wy * uy + wz * uz;
      wx -= along * ux;
      wy -= along * uy;
      wz -= along * uz;
      const wanted = Math.hypot(wx, wy, wz);
      const current = Math.hypot(fx, fy, fz);
      if (wanted > 1e-6 && current > 1e-6) {
        wx /= wanted;
        wy /= wanted;
        wz /= wanted;
        fx /= current;
        fy /= current;
        fz /= current;
        const angle = Math.acos(Math.max(-1, Math.min(1, fx * wx + fy * wy + fz * wz)));
        const step = TURN_RATE * dtS;
        if (angle <= step) {
          fx = wx;
          fy = wy;
          fz = wz;
        } else {
          // Rotate towards the wanted direction about up by `step` (side = up × forward).
          const sx = uy * fz - uz * fy;
          const sy = uz * fx - ux * fz;
          const sz = ux * fy - uy * fx;
          const sign = sx * wx + sy * wy + sz * wz >= 0 ? 1 : -1;
          const c = Math.cos(step);
          const s = Math.sin(step) * sign;
          fx = fx * c + sx * s;
          fy = fy * c + sy * s;
          fz = fz * c + sz * s;
        }
      }
    }
    this.#setForward(o, fx, fy, fz);
  }

  /** Position (mm) and orientation quaternion of ant `i` into `out[offset..offset+6]`. */
  writePose(i: number, out: Float32Array, offset: number): void {
    writeAntPose(out, offset, this.#pos, this.#up, this.#forward, i * 3);
  }

  /**
   * Ant `i`'s pose as the save holds it: position, up, forward, direction of travel and the
   * point it walks to.
   */
  poseState(i: number): number[] {
    const o = i * 3;
    const out: number[] = [];
    for (const array of [this.#pos, this.#up, this.#forward, this.#travel]) {
      out.push(array[o] ?? 0, array[o + 1] ?? 0, array[o + 2] ?? 0);
    }
    for (let k = 0; k < ANCHOR_FLOATS; k++) out.push(this.#goalAnchor[i * ANCHOR_FLOATS + k] ?? 0);
    return out;
  }

  /** Puts ant `i` back as it was saved. */
  restore(
    i: number,
    region: RegionId,
    cell: number,
    target: number,
    speed: number,
    pose: readonly number[],
  ): void {
    if (pose.length !== POSE_STATE_FLOATS) {
      throw new RangeError(`A pose has ${POSE_STATE_FLOATS} numbers`);
    }
    this.region[i] = region;
    this.cell[i] = cell;
    this.speed[i] = speed;
    const o = i * 3;
    [this.#pos, this.#up, this.#forward, this.#travel].forEach((array, a) => {
      for (let k = 0; k < 3; k++) array[o + k] = pose[a * 3 + k] ?? 0;
    });
    for (let k = 0; k < ANCHOR_FLOATS; k++) {
      this.#goalAnchor[i * ANCHOR_FLOATS + k] = pose[12 + k] ?? 0;
    }
    this.target[i] = target;
    this.#count(i, region, target >= 0 ? target : cell);
  }

  /** How many regions the ants can be in. */
  get regionCount(): number {
    return this.#graphs.length;
  }

  /** The number of cells of `region`'s graph. */
  cellCount(region: RegionId): number {
    return this.#graph(region).cellCount;
  }

  /** Position of ant `i` (mm) into `out[offset..offset+2]`. */
  position(i: number, out: Float32Array, offset: number): void {
    const o = i * 3;
    out[offset] = this.#pos[o] ?? 0;
    out[offset + 1] = this.#pos[o + 1] ?? 0;
    out[offset + 2] = this.#pos[o + 2] ?? 0;
  }

  /** Ant `i` counts in `cell` of `region` from now on (and no longer where it did). */
  #count(i: number, region: RegionId, cell: number): void {
    const occupancy = this.#occupancy;
    if (!occupancy) return;
    const was = this.#countedCell[i] ?? -1;
    if (was === cell && this.#countedRegion[i] === region) return;
    if (was >= 0) occupancy.leave((this.#countedRegion[i] ?? 0) as RegionId, was);
    this.#countedCell[i] = cell;
    this.#countedRegion[i] = region;
    if (cell >= 0) occupancy.enter(region, cell);
  }

  #setForward(o: number, x: number, y: number, z: number): void {
    const length = Math.hypot(x, y, z);
    if (length < 1e-6) {
      return;
    }
    this.#forward[o] = x / length;
    this.#forward[o + 1] = y / length;
    this.#forward[o + 2] = z / length;
  }

  #graph(region: RegionId): NavGraph {
    const graph = this.#graphs[region];
    if (!graph) throw new RangeError(`Unknown region ${region}`);
    return graph;
  }
}
