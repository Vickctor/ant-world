import type { VoxelGridSize } from './VoxelGrid';

/**
 * How a voxel grid is cut into chunks for meshing (docs/ARCHITECTURE.md "Méretek"): chunks of
 * `cx × cy × cz` voxels, the last ones clipped at the grid's edge. A chunk's id is
 * i + countX·(j + countY·k).
 */
export class ChunkLayout {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly countX: number;
  readonly countY: number;
  readonly countZ: number;
  readonly count: number;
  readonly #size: VoxelGridSize;

  constructor(size: VoxelGridSize, chunk: readonly [number, number, number]) {
    const [cx, cy, cz] = chunk;
    if (![cx, cy, cz].every((n) => Number.isInteger(n) && n > 0)) {
      throw new RangeError(`Invalid chunk size ${cx} × ${cy} × ${cz}`);
    }
    this.#size = size;
    this.cx = cx;
    this.cy = cy;
    this.cz = cz;
    this.countX = Math.ceil(size.sx / cx);
    this.countY = Math.ceil(size.sy / cy);
    this.countZ = Math.ceil(size.sz / cz);
    this.count = this.countX * this.countY * this.countZ;
  }

  /** The first voxel of `chunk` and its size (clipped at the grid edge), into `out[0..5]`. */
  bounds(chunk: number, out: Int32Array): void {
    const i = chunk % this.countX;
    const j = Math.floor(chunk / this.countX) % this.countY;
    const k = Math.floor(chunk / (this.countX * this.countY));
    const x0 = i * this.cx;
    const y0 = j * this.cy;
    const z0 = k * this.cz;
    out[0] = x0;
    out[1] = y0;
    out[2] = z0;
    out[3] = Math.min(this.cx, this.#size.sx - x0);
    out[4] = Math.min(this.cy, this.#size.sy - y0);
    out[5] = Math.min(this.cz, this.#size.sz - z0);
  }

  /**
   * The chunks whose window, reaching `halo` voxels beyond the chunk, holds voxel (x, y, z):
   * a change there changes their meshes. Writes the ids to `out`, returns how many.
   */
  chunksNear(x: number, y: number, z: number, halo: number, out: Int32Array): number {
    const i0 = clampIndex(Math.floor((x - halo) / this.cx), this.countX);
    const i1 = clampIndex(Math.floor((x + halo) / this.cx), this.countX);
    const j0 = clampIndex(Math.floor((y - halo) / this.cy), this.countY);
    const j1 = clampIndex(Math.floor((y + halo) / this.cy), this.countY);
    const k0 = clampIndex(Math.floor((z - halo) / this.cz), this.countZ);
    const k1 = clampIndex(Math.floor((z + halo) / this.cz), this.countZ);
    let n = 0;
    for (let k = k0; k <= k1; k++) {
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (n < out.length) {
            out[n++] = i + this.countX * (j + this.countY * k);
          }
        }
      }
    }
    return n;
  }
}

function clampIndex(value: number, count: number): number {
  return Math.max(0, Math.min(count - 1, value));
}
