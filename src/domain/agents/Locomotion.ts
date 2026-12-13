import { writeQuaternionFromBasis } from '../core/basisQuaternion';
import { ANCHOR_FLOATS, type NavGraph } from '../nav/NavGraph';
import type { RegionId } from '../world/Region';

/** Turning speed of the body, rad/s: corners of the cell path become smooth turns. */
const TURN_RATE = 7;
/** How fast the up direction follows the surface on voxel ground (1/s). */
const UP_RATE = 9;

/**
 * How ants move (docs/ARCHITECTURE.md "Navigáció"): each ant walks straight from its
 * current cell's anchor to its target cell's anchor, at its own speed; on continuous
 * ground it follows the ground on the way. The body turns towards the direction of travel
 * at a limited rate and its up direction follows the surface, so floor → wall → ceiling
 * and the cell path's corners read as smooth motion. Structure of arrays; nothing is
 * allocated per tick.
 */
export class Locomotion {
  readonly count: number;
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

  constructor(count: number, graphs: readonly NavGraph[]) {
    this.count = count;
    this.#graphs = graphs;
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
    this.#graph(this.region[i] ?? 0).anchor(cell, this.#goalAnchor, i * ANCHOR_FLOATS);
  }

  /**
   * Walks ant `i` up to `budgetMm` towards its target. Returns the distance left over: more
   * than zero when it reached the target (which then becomes its cell) on the way.
   */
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
    if (length <= budgetMm) {
      pos[o] = this.#goalAnchor[g] ?? 0;
      pos[o + 1] = this.#goalAnchor[g + 1] ?? 0;
      pos[o + 2] = this.#goalAnchor[g + 2] ?? 0;
      this.cell[i] = target;
      this.target[i] = -1;
      graph.conform(pos, o, this.#up, o);
      return budgetMm - length;
    }
    const t = budgetMm / length;
    pos[o] = (pos[o] ?? 0) + dx * t;
    pos[o + 1] = (pos[o + 1] ?? 0) + dy * t;
    pos[o + 2] = (pos[o + 2] ?? 0) + dz * t;
    graph.conform(pos, o, this.#up, o);
    return 0;
  }

  /**
   * Turns the body for `dtS` seconds: up towards the surface ahead (on voxel ground; the
   * ground sets it on the surface), forward towards the direction of travel.
   */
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
    const o = i * 3;
    out[offset] = this.#pos[o] ?? 0;
    out[offset + 1] = this.#pos[o + 1] ?? 0;
    out[offset + 2] = this.#pos[o + 2] ?? 0;
    const ux = this.#up[o] ?? 0;
    const uy = this.#up[o + 1] ?? 1;
    const uz = this.#up[o + 2] ?? 0;
    let fx = this.#forward[o] ?? 1;
    let fy = this.#forward[o + 1] ?? 0;
    let fz = this.#forward[o + 2] ?? 0;
    const along = fx * ux + fy * uy + fz * uz;
    fx -= along * ux;
    fy -= along * uy;
    fz -= along * uz;
    const length = Math.hypot(fx, fy, fz) || 1;
    fx /= length;
    fy /= length;
    fz /= length;
    // Columns: X = left = up × forward, Y = up, Z = forward.
    const lx = uy * fz - uz * fy;
    const ly = uz * fx - ux * fz;
    const lz = ux * fy - uy * fx;
    writeQuaternionFromBasis(out, offset + 3, lx, ly, lz, ux, uy, uz, fx, fy, fz);
  }

  /** Position of ant `i` (mm) into `out[offset..offset+2]`. */
  position(i: number, out: Float32Array, offset: number): void {
    const o = i * 3;
    out[offset] = this.#pos[o] ?? 0;
    out[offset + 1] = this.#pos[o + 1] ?? 0;
    out[offset + 2] = this.#pos[o + 2] ?? 0;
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
