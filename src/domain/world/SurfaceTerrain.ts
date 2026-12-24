import type { SurfaceRaise } from './SurfaceRaise';

/**
 * The garden's ground (docs/ARCHITECTURE.md "Élőhelyek"): a height field over the square
 * patch centred on the origin, x to the right and z towards the default camera, in mm.
 * Heights sit on a regular grid; between them the ground is two triangles per cell, split
 * along the same diagonal as the drawn mesh, so ants stand exactly on what is drawn.
 * The blueprint gives the shape; the mound the diggers carry out lies on top of it, in a
 * `SurfaceRaise` (M3-01b), and `raise`, `lower` and `slide` are the only ways to change it.
 */
export class SurfaceTerrain {
  readonly cells: number;
  readonly cellMm: number;
  readonly halfMm: number;
  readonly #heights: Float32Array;
  readonly #raise: SurfaceRaise | null;

  /**
   * `heights`: (cells + 1)² samples, x fastest, the blueprint's shape; taken over, not copied.
   * `raise`: the ground raised on top of it, of the same grid; null where it never changes.
   */
  constructor(
    cells: number,
    cellMm: number,
    heights: Float32Array,
    raise: SurfaceRaise | null = null,
  ) {
    if (heights.length !== (cells + 1) * (cells + 1)) {
      throw new RangeError(
        `Height field holds ${heights.length} samples, expected ${(cells + 1) ** 2}`,
      );
    }
    this.cells = cells;
    this.cellMm = cellMm;
    this.halfMm = (cells * cellMm) / 2;
    this.#heights = heights;
    if (raise && raise.side !== cells + 1) {
      throw new RangeError(`The raised ground has side ${raise.side}, expected ${cells + 1}`);
    }
    this.#raise = raise;
  }

  /** The same shape with other soil raised on it (or none); the shape's samples are shared. */
  raisedWith(raise: SurfaceRaise | null): SurfaceTerrain {
    return new SurfaceTerrain(this.cells, this.cellMm, this.#heights, raise);
  }

  /** Samples along a side of the grid. */
  get side(): number {
    return this.cells + 1;
  }

  /** The raised ground on top of the blueprint's shape; null where it never changes. */
  get raised(): SurfaceRaise | null {
    return this.#raise;
  }

  /** Height of sample `k` (mm), raised ground included. */
  sampleHeight(k: number): number {
    return (this.#heights[k] ?? 0) + (this.#raise?.heights[k] ?? 0);
  }

  /** Raises sample `k` by `mm` (the soil of `mm` × cellMm² mm³); `k` off the grid: nothing. */
  raise(k: number, mm: number): void {
    const raise = this.#raise;
    if (!raise || !(mm > 0) || k < 0 || k >= raise.heights.length) return;
    raise.heights[k] = (raise.heights[k] ?? 0) + mm;
    raise.touch();
  }

  /**
   * Lowers sample `k` by up to `mm` of the soil raised on it (M8-02); the blueprint's ground
   * stays. Returns by how much.
   */
  lower(k: number, mm: number): number {
    const raise = this.#raise;
    if (!raise || !(mm > 0)) return 0;
    const at = raise.heights[k] ?? 0;
    const taken = Math.min(mm, at);
    if (!(taken > 0)) return 0;
    raise.heights[k] = at - taken;
    raise.touch();
    return taken;
  }

  /**
   * Moves `mm` of raised soil from sample `from` to `to` (the mound settling); never more than
   * is raised at `from`, so the blueprint's ground stays. Returns how much moved.
   */
  slide(from: number, to: number, mm: number): number {
    const raise = this.#raise;
    if (!raise || from === to || !(mm > 0)) return 0;
    const heights = raise.heights;
    const moved = Math.min(mm, heights[from] ?? 0);
    if (!(moved > 0) || to < 0 || to >= heights.length) return 0;
    heights[from] = Math.max(0, (heights[from] ?? 0) - moved);
    heights[to] = (heights[to] ?? 0) + moved;
    raise.touch();
    return moved;
  }

  get sizeMm(): number {
    return 2 * this.halfMm;
  }

  /** Ground height (mm) as drawn; 0 off the patch. */
  heightAt(x: number, z: number): number {
    const half = this.halfMm;
    if (x < -half || x > half || z < -half || z > half) {
      return 0;
    }
    const n = this.cells;
    const gx = Math.min((x + half) / this.cellMm, n - 1e-6);
    const gz = Math.min((z + half) / this.cellMm, n - 1e-6);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const side = n + 1;
    const k = j * side + i;
    const a = this.sampleHeight(k);
    const b = this.sampleHeight(k + 1);
    const c = this.sampleHeight(k + side);
    const d = this.sampleHeight(k + side + 1);
    // Triangles (a, b, d) and (a, d, c), split along the a–d diagonal like the mesh.
    return fx >= fz ? a + (b - a) * fx + (d - b) * fz : a + (d - c) * fx + (c - a) * fz;
  }

  /** How much the ground at (x, z) is raised above the blueprint's (mm), bilinear; 0 off it. */
  raisedAt(x: number, z: number): number {
    const raised = this.#raise?.heights;
    const half = this.halfMm;
    if (!raised || x < -half || x > half || z < -half || z > half) return 0;
    const n = this.cells;
    const gx = Math.min((x + half) / this.cellMm, n - 1e-6);
    const gz = Math.min((z + half) / this.cellMm, n - 1e-6);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const k = j * (n + 1) + i;
    const top = (raised[k] ?? 0) * (1 - fx) + (raised[k + 1] ?? 0) * fx;
    const bottom = (raised[k + n + 1] ?? 0) * (1 - fx) + (raised[k + n + 2] ?? 0) * fx;
    return top * (1 - fz) + bottom * fz;
  }

  /** Smoothed unit normal at (x, z), written to `out[offset..offset+2]`. */
  normalAt(x: number, z: number, out: Float32Array, offset = 0): void {
    const e = this.cellMm;
    const hx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const hz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    const length = Math.hypot(hx, 1, hz);
    out[offset] = -hx / length;
    out[offset + 1] = 1 / length;
    out[offset + 2] = -hz / length;
  }
}
