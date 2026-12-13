/**
 * The garden's ground (docs/ARCHITECTURE.md "Élőhelyek"): a height field over the square
 * patch centred on the origin, x to the right and z towards the default camera, in mm.
 * Heights sit on a regular grid; between them the ground is two triangles per cell, split
 * along the same diagonal as the drawn mesh, so ants stand exactly on what is drawn.
 * Later `raise` (the mound) becomes the only way to change it.
 */
export class SurfaceTerrain {
  readonly cells: number;
  readonly cellMm: number;
  readonly halfMm: number;
  readonly #heights: Float32Array;

  /** `heights`: (cells + 1)² samples, x fastest; taken over, not copied. */
  constructor(cells: number, cellMm: number, heights: Float32Array) {
    if (heights.length !== (cells + 1) * (cells + 1)) {
      throw new RangeError(
        `Height field holds ${heights.length} samples, expected ${(cells + 1) ** 2}`,
      );
    }
    this.cells = cells;
    this.cellMm = cellMm;
    this.halfMm = (cells * cellMm) / 2;
    this.#heights = heights;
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
    const h = this.#heights;
    const a = h[j * side + i] ?? 0;
    const b = h[j * side + i + 1] ?? 0;
    const c = h[(j + 1) * side + i] ?? 0;
    const d = h[(j + 1) * side + i + 1] ?? 0;
    // Triangles (a, b, d) and (a, d, c), split along the a–d diagonal like the mesh.
    return fx >= fz ? a + (b - a) * fx + (d - b) * fz : a + (d - c) * fx + (c - a) * fz;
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
