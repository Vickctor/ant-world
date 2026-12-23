import type { VoxelGridView } from '../soil/VoxelGrid';

/** The surface lies where the soil is this dense: the mesher draws it there too. */
const ISO = 0.5;
/** Steps to the surface; each comes most of the way. */
const STEPS = 5;
/** Near enough to it, in density. */
const NEAR = 0.04;
/** A flatter density than this (1/voxel) tells no way out: deep in the soil, or in the open. */
const FLAT = 0.02;
/** One step goes at most this far (voxels). */
const MOST = 0.75;
/** [1 2 1] / 4, as the mesher rounds the walls in the slice's plane. */
const KERNEL = [0.25, 0.5, 0.25] as const;

/**
 * The nest's walls as one smooth surface (M9-03): floor, wall and ceiling run into each other
 * round their corners, as the soil's mesh draws them. The slice's cut face is closed here: for the
 * ant inside it is a wall like the others. Reads the voxels as they are now, dug or filled.
 */
export class SoilSurface {
  readonly #grid: VoxelGridView;
  readonly #corner = new Float64Array(8);
  readonly #slope = new Float64Array(3);

  constructor(grid: VoxelGridView) {
    this.#grid = grid;
  }

  /** How dense the soil is at (x, y, z) mm: 0 in the open, 1 inside it. */
  density(x: number, y: number, z: number): number {
    const c = this.#corner;
    const slope = this.#slope;
    const { voxelMm } = this.#grid;
    const gx = x / voxelMm - 0.5;
    const gy = y / voxelMm - 0.5;
    const gz = z / voxelMm - 0.5;
    const [ix, iy, iz] = [Math.floor(gx), Math.floor(gy), Math.floor(gz)];
    const [fx, fy, fz] = [gx - ix, gy - iy, gz - iz];
    for (let k = 0; k < 8; k++) {
      c[k] = this.#rounded(ix + (k & 1), iy + ((k >> 1) & 1), iz + (k >> 2));
    }
    // Along x, then y, then z: the value between the corners, and how it changes on the way.
    const low = between(c, 0, fx, fy);
    const high = between(c, 4, fx, fy);
    slope[0] = mix(alongX(c, 0, fy), alongX(c, 4, fy), fz);
    slope[1] = mix(alongY(c, 0, fx), alongY(c, 4, fx), fz);
    slope[2] = high - low;
    return mix(low, high, fz);
  }

  /**
   * Brings the point at `frame[0]` onto the nearest surface and writes the up there, away from the
   * soil, at `frame[3]`; false, with the frame as it was, where there is none near.
   */
  settle(frame: Float32Array): boolean {
    const { voxelMm } = this.#grid;
    let [x = 0, y = 0, z = 0] = frame;
    for (let k = 0; k <= STEPS; k++) {
      const off = this.density(x, y, z) - ISO;
      const [sx = 0, sy = 0, sz = 0] = this.#slope;
      const steep = Math.hypot(sx, sy, sz);
      if (steep < FLAT) return false;
      if (Math.abs(off) < NEAR) {
        frame[0] = x;
        frame[1] = y;
        frame[2] = z;
        frame[3] = -sx / steep;
        frame[4] = -sy / steep;
        frame[5] = -sz / steep;
        return true;
      }
      const go = (Math.max(-MOST, Math.min(MOST, off / steep)) * voxelMm) / steep;
      x -= sx * go;
      y -= sy * go;
      z -= sz * go;
    }
    return false;
  }

  /** Voxel (x, y, z) rounded with its neighbours in the slice's plane. */
  #rounded(x: number, y: number, z: number): number {
    if (z >= this.#grid.sz) return 1;
    let sum = 0;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        if (this.#grid.materialAt(x + i - 1, y + j - 1, z) === 0) continue;
        sum += (KERNEL[i] ?? 0) * (KERNEL[j] ?? 0);
      }
    }
    return sum;
  }
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** The density at (fx, fy) on the four corners from `o` (x first, then y). */
function between(c: Float64Array, o: number, fx: number, fy: number): number {
  return mix(mix(c[o] ?? 0, c[o + 1] ?? 0, fx), mix(c[o + 2] ?? 0, c[o + 3] ?? 0, fx), fy);
}

/** How the density grows along x there. */
function alongX(c: Float64Array, o: number, fy: number): number {
  return mix((c[o + 1] ?? 0) - (c[o] ?? 0), (c[o + 3] ?? 0) - (c[o + 2] ?? 0), fy);
}

/** …and along y. */
function alongY(c: Float64Array, o: number, fx: number): number {
  return mix((c[o + 2] ?? 0) - (c[o] ?? 0), (c[o + 3] ?? 0) - (c[o + 1] ?? 0), fx);
}
