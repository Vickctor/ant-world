import type { Rng } from '@domain/core/Rng';
import type { TerrainMesh } from '@view3d/garden/TerrainView';

/** The patch to build (mm): x to the right, z towards the default camera, centred on 0. */
export interface TerrainLayout {
  readonly sizeMm: number;
  /** Grid cell edge of the patch mesh; rounded so the patch holds a whole number of cells. */
  readonly cellMm: number;
  readonly entranceMm: readonly [number, number];
  readonly lawnEdgeZMm: number;
}

type Rgb = readonly [number, number, number];

const BARE_SOIL: Rgb = [0.4, 0.29, 0.18];
const DARK_SOIL: Rgb = [0.3, 0.22, 0.14];
const LAWN_GROUND: Rgb = [0.27, 0.34, 0.13];
const MOUND: Rgb = [0.54, 0.42, 0.27];
const HOLE: Rgb = [0.17, 0.12, 0.08];

const LAWN_RAISE_MM = 2;
/** The relief fades out between this share of the half size and the patch edge. */
const EDGE_FALLOFF = 0.8;
const MOUND_HEIGHT_MM = 6;
const MOUND_RADIUS_MM = 15;
const MOUND_WIDTH_MM = 8;
const HOLE_RADIUS_MM = 5;
const HOLE_DEPTH_MM = 7;

/**
 * Stand-in for the garden's surface terrain until the real model exists (M1-01): a gentle
 * height field with a lawn on the far side, bare soil in front and a crater-like mound around
 * the nest entrance. The relief fades to zero at the patch edge, where a flat skirt takes
 * over. `heightAt` interpolates exactly like the mesh triangles, so the ants stand on what is
 * drawn.
 */
export class SyntheticTerrain {
  readonly sizeMm: number;
  readonly halfMm: number;
  readonly cells: number;
  readonly cellMm: number;
  readonly entranceMm: readonly [number, number];
  readonly #lawnEdgeZ: number;
  readonly #heights: Float32Array;
  readonly #phase: Float64Array;

  constructor(layout: TerrainLayout, rng: Rng) {
    this.sizeMm = layout.sizeMm;
    this.halfMm = layout.sizeMm / 2;
    this.cells = Math.max(2, Math.round(layout.sizeMm / layout.cellMm));
    this.cellMm = layout.sizeMm / this.cells;
    this.entranceMm = layout.entranceMm;
    this.#lawnEdgeZ = layout.lawnEdgeZMm;
    this.#phase = new Float64Array(8);
    for (let i = 0; i < this.#phase.length; i++) {
      this.#phase[i] = rng.float() * Math.PI * 2;
    }

    const side = this.cells + 1;
    this.#heights = new Float32Array(side * side);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        this.#heights[j * side + i] = this.#field(this.#gridX(i), this.#gridX(j));
      }
    }
  }

  /** Lawn cover, 0 (bare soil) to 1 (lawn); defined beyond the patch as well. */
  lawn(x: number, z: number): number {
    const p = this.#phase;
    const edge =
      this.#lawnEdgeZ +
      22 * Math.sin(x * 0.012 + (p[0] ?? 0)) +
      9 * Math.sin(x * 0.037 + (p[1] ?? 0));
    return smoothstep(-10, 10, edge - z);
  }

  /** How much the entrance mound covers this point, 0 to 1. */
  mound(x: number, z: number): number {
    const r = Math.hypot(x - this.entranceMm[0], z - this.entranceMm[1]);
    if (r <= MOUND_RADIUS_MM) {
      return 1;
    }
    const u = (r - MOUND_RADIUS_MM) / (MOUND_WIDTH_MM * 1.4);
    return Math.exp(-u * u);
  }

  /** Ground height (mm) as drawn: the mesh's own triangle interpolation; 0 off the patch. */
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

  /** Smoothed unit surface normal at (x, z), written to `out[offset..offset+2]`. */
  normalAt(x: number, z: number, out: Float32Array, offset = 0): void {
    const e = this.cellMm;
    const hx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const hz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    const length = Math.hypot(hx, 1, hz);
    out[offset] = -hx / length;
    out[offset + 1] = 1 / length;
    out[offset + 2] = -hz / length;
  }

  /** The detailed patch: a regular grid, two triangles per cell. */
  buildMesh(): TerrainMesh {
    const side = this.cells + 1;
    const positions = new Float32Array(side * side * 3);
    const normals = new Float32Array(side * side * 3);
    const colors = new Uint8Array(side * side * 4);
    const rgba = new Float32Array(4);
    const e = 0.5;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const v = j * side + i;
        const x = this.#gridX(i);
        const z = this.#gridX(j);
        positions[v * 3] = x;
        positions[v * 3 + 1] = this.#heights[v] ?? 0;
        positions[v * 3 + 2] = z;

        const hx = (this.#field(x + e, z) - this.#field(x - e, z)) / (2 * e);
        const hz = (this.#field(x, z + e) - this.#field(x, z - e)) / (2 * e);
        const length = Math.hypot(hx, 1, hz);
        normals[v * 3] = -hx / length;
        normals[v * 3 + 1] = 1 / length;
        normals[v * 3 + 2] = -hz / length;

        this.#color(x, z, rgba);
        writeColor(colors, v, rgba);
      }
    }
    return { positions, normals, colors, indices: gridIndices(this.cells, this.cells, () => true) };
  }

  /**
   * A flat skirt from the patch edge out to `outerHalfMm`, coarse, fading into `horizon` so
   * the garden has no visible end. The patch edge lies on the skirt's grid lines.
   */
  buildSkirt(outerHalfMm: number, horizon: Rgb): TerrainMesh {
    const perHalf = Math.max(1, Math.round(this.halfMm / 125));
    const cell = this.halfMm / perHalf;
    const cells = 2 * Math.ceil(outerHalfMm / cell);
    const outer = (cells / 2) * cell;
    const side = cells + 1;
    const positions = new Float32Array(side * side * 3);
    const normals = new Float32Array(side * side * 3);
    const colors = new Uint8Array(side * side * 4);
    const rgba = new Float32Array(4);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const v = j * side + i;
        const x = -outer + i * cell;
        const z = -outer + j * cell;
        positions[v * 3] = x;
        positions[v * 3 + 2] = z;
        normals[v * 3 + 1] = 1;
        this.#color(x, z, rgba);
        const fade = smoothstep(
          this.halfMm * 1.3,
          outer * 0.85,
          Math.max(Math.abs(x), Math.abs(z)),
        );
        for (let k = 0; k < 3; k++) {
          rgba[k] = (rgba[k] ?? 0) + ((horizon[k] ?? 0) - (rgba[k] ?? 0)) * fade;
        }
        writeColor(colors, v, rgba);
      }
    }
    const inner = this.halfMm - 1e-3;
    const indices = gridIndices(cells, cells, (i, j) => {
      const x = -outer + (i + 0.5) * cell;
      const z = -outer + (j + 0.5) * cell;
      return Math.abs(x) > inner || Math.abs(z) > inner;
    });
    return { positions, normals, colors, indices };
  }

  #gridX(index: number): number {
    return -this.halfMm + index * this.cellMm;
  }

  #field(x: number, z: number): number {
    const p = this.#phase;
    const relief =
      2.6 * Math.sin(x * 0.019 + (p[2] ?? 0)) * Math.sin(z * 0.016 + (p[3] ?? 0)) +
      1.1 *
        Math.sin(x * 0.051 + z * 0.037 + (p[4] ?? 0)) *
        Math.sin(z * 0.063 - x * 0.029 + (p[5] ?? 0)) +
      0.35 * Math.sin(x * 0.17 + (p[6] ?? 0)) * Math.sin(z * 0.15 + (p[7] ?? 0));
    const edge = 1 - smoothstep(EDGE_FALLOFF, 1, Math.max(Math.abs(x), Math.abs(z)) / this.halfMm);
    const r = Math.hypot(x - this.entranceMm[0], z - this.entranceMm[1]);
    const ring = (r - MOUND_RADIUS_MM) / MOUND_WIDTH_MM;
    const hole = r / HOLE_RADIUS_MM;
    return (
      (relief + LAWN_RAISE_MM * this.lawn(x, z)) * edge +
      MOUND_HEIGHT_MM * Math.exp(-ring * ring) -
      HOLE_DEPTH_MM * Math.exp(-hole * hole)
    );
  }

  #color(x: number, z: number, out: Float32Array): void {
    const p = this.#phase;
    const variation =
      0.5 + 0.5 * Math.sin(x * 0.09 + (p[2] ?? 0)) * Math.sin(z * 0.08 + (p[4] ?? 0));
    const lawn = this.lawn(x, z);
    const mound = this.mound(x, z) * 0.85;
    const r = Math.hypot(x - this.entranceMm[0], z - this.entranceMm[1]) / (HOLE_RADIUS_MM * 1.3);
    const hole = Math.exp(-r * r);
    for (let k = 0; k < 3; k++) {
      const soil = mixChannel(BARE_SOIL, DARK_SOIL, k, variation * 0.7);
      let value = soil + ((LAWN_GROUND[k] ?? 0) - soil) * lawn;
      value += ((MOUND[k] ?? 0) - value) * mound;
      value += ((HOLE[k] ?? 0) - value) * hole;
      out[k] = value;
    }
    out[3] = 1 - 0.45 * hole;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mixChannel(a: Rgb, b: Rgb, channel: number, t: number): number {
  const from = a[channel] ?? 0;
  return from + ((b[channel] ?? 0) - from) * t;
}

function writeColor(out: Uint8Array, vertex: number, rgba: Float32Array): void {
  for (let k = 0; k < 4; k++) {
    out[vertex * 4 + k] = Math.round(Math.max(0, Math.min(1, rgba[k] ?? 0)) * 255);
  }
}

/** Two upward-facing triangles per kept cell, split along the a–d diagonal. */
function gridIndices(
  columns: number,
  rows: number,
  keep: (column: number, row: number) => boolean,
): Uint32Array {
  const side = columns + 1;
  const out: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      if (!keep(i, j)) continue;
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      out.push(a, d, b, a, c, d);
    }
  }
  return Uint32Array.from(out);
}
