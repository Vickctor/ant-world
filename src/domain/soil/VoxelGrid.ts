import type { Hashable, StateHasher } from '../core/StateHasher';
import { AIR, type SoilMaterialId } from './SoilMaterial';
import { VoxelChangeLog, type VoxelChangeLogView } from './VoxelChangeLog';

/** A voxel's index in its grid: x + sx·(y + sy·z). */
export type CellId = number;

/** Grid size in voxels, and the voxel edge (a parameter, not a baked-in constant). */
export interface VoxelGridSize {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly voxelMm: number;
}

/** What readers (navigation, meshing, views through the application) may see. */
export interface VoxelGridView extends VoxelGridSize {
  readonly cellCount: number;
  /** Grows with every change. */
  readonly version: number;
  readonly changes: VoxelChangeLogView;
  index(x: number, y: number, z: number): CellId;
  material(cell: CellId): SoilMaterialId;
  isSolid(cell: CellId): boolean;
  /** Any coordinates: outside the grid the boundary rule applies (see `VoxelGrid`). */
  materialAt(x: number, y: number, z: number): SoilMaterialId;
  /**
   * Copies the box starting at voxel (x0, y0, z0), `wx × wy × wz` voxels, into `out`
   * (x fastest), applying the boundary rule outside the grid. The mesher's window.
   */
  copyWindow(
    x0: number,
    y0: number,
    z0: number,
    wx: number,
    wy: number,
    wz: number,
    out: Uint8Array,
  ): void;
}

/**
 * The soil of a habitat as one flat byte array of material ids, x fastest, then y (up), then
 * z (towards the viewer: z = sz − 1 is the cut face). `set` is the only way to change it,
 * and every change goes to the change log.
 *
 * Outside the grid: above the top (y ≥ sy) and in front of the cut face (z ≥ sz) is air, the
 * garden and the viewer's side; everywhere else is `outsideMaterial`, so the mesher closes
 * nothing at the sides, the bottom and the back.
 */
export class VoxelGrid implements VoxelGridView, Hashable {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly voxelMm: number;
  readonly cellCount: number;
  readonly #data: Uint8Array;
  readonly #outside: SoilMaterialId;
  readonly #changes: VoxelChangeLog;
  #version = 0;

  /** `data` (taken over, not copied) holds the initial materials, x fastest. */
  constructor(
    size: VoxelGridSize,
    data: Uint8Array,
    outsideMaterial: SoilMaterialId,
    changeLogCapacity?: number,
  ) {
    const { sx, sy, sz } = size;
    if (![sx, sy, sz].every((n) => Number.isInteger(n) && n > 0)) {
      throw new RangeError(`Invalid voxel grid size ${sx} × ${sy} × ${sz}`);
    }
    if (data.length !== sx * sy * sz) {
      throw new RangeError(`Voxel data holds ${data.length} cells, expected ${sx * sy * sz}`);
    }
    if (outsideMaterial === AIR) {
      throw new RangeError('The material outside the grid must be solid');
    }
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    this.voxelMm = size.voxelMm;
    this.cellCount = sx * sy * sz;
    this.#data = data;
    this.#outside = outsideMaterial;
    this.#changes = new VoxelChangeLog(changeLogCapacity);
  }

  get version(): number {
    return this.#version;
  }

  /** The material below, beside and behind the grid. */
  get outsideMaterial(): SoilMaterialId {
    return this.#outside;
  }

  /** A copy of every cell's material, x fastest: the grid's part of the save. */
  copyMaterials(): Uint8Array {
    return this.#data.slice();
  }

  get changes(): VoxelChangeLogView {
    return this.#changes;
  }

  index(x: number, y: number, z: number): CellId {
    return x + this.sx * (y + this.sy * z);
  }

  /** The coordinates of `cell`, written to `out[0..2]`. */
  coords(cell: CellId, out: Int32Array): void {
    const sx = this.sx;
    const sy = this.sy;
    out[0] = cell % sx;
    out[1] = Math.floor(cell / sx) % sy;
    out[2] = Math.floor(cell / (sx * sy));
  }

  contains(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  material(cell: CellId): SoilMaterialId {
    return this.#data[cell] ?? AIR;
  }

  isSolid(cell: CellId): boolean {
    return (this.#data[cell] ?? AIR) !== AIR;
  }

  materialAt(x: number, y: number, z: number): SoilMaterialId {
    if (this.contains(x, y, z)) {
      return this.#data[x + this.sx * (y + this.sy * z)] ?? AIR;
    }
    return y >= this.sy || z >= this.sz ? AIR : this.#outside;
  }

  /** The only way to change the soil. Returns false (and logs nothing) if nothing changed. */
  set(cell: CellId, material: SoilMaterialId): boolean {
    if (cell < 0 || cell >= this.cellCount) {
      throw new RangeError(`Cell ${cell} is outside the grid`);
    }
    if (this.#data[cell] === material) {
      return false;
    }
    this.#data[cell] = material;
    this.#version++;
    this.#changes.record(cell);
    return true;
  }

  /** Size, voxel edge and every cell, four cells per word. */
  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.sx).uint32(this.sy).uint32(this.sz).float64(this.voxelMm);
    hasher.uint32(this.#outside);
    const data = this.#data;
    const whole = data.length - (data.length % 4);
    for (let i = 0; i < whole; i += 4) {
      hasher.uint32(
        (data[i] ?? 0) |
          ((data[i + 1] ?? 0) << 8) |
          ((data[i + 2] ?? 0) << 16) |
          ((data[i + 3] ?? 0) << 24),
      );
    }
    for (let i = whole; i < data.length; i++) {
      hasher.uint32(data[i] ?? 0);
    }
  }

  copyWindow(
    x0: number,
    y0: number,
    z0: number,
    wx: number,
    wy: number,
    wz: number,
    out: Uint8Array,
  ): void {
    if (out.length < wx * wy * wz) {
      throw new RangeError(`Window buffer holds ${out.length} bytes, needs ${wx * wy * wz}`);
    }
    const { sy, sz } = this;
    let o = 0;
    for (let k = 0; k < wz; k++) {
      const z = z0 + k;
      for (let j = 0; j < wy; j++) {
        const y = y0 + j;
        const rowInside = y >= 0 && y < sy && z >= 0 && z < sz;
        // Beyond the far edges is air; elsewhere outside the grid, the outside material.
        const fill = y >= sy || z >= sz ? AIR : this.#outside;
        this.#copyRow(x0, wx, rowInside ? this.sx * (y + sy * z) : -1, fill, out, o);
        o += wx;
      }
    }
  }

  /** One window row of `copyWindow` from `out[o]`; `rowBase` −1 is a row outside the grid. */
  #copyRow(
    x0: number,
    wx: number,
    rowBase: number,
    fill: number,
    out: Uint8Array,
    o: number,
  ): void {
    const sx = this.sx;
    const data = this.#data;
    for (let i = 0; i < wx; i++) {
      const x = x0 + i;
      out[o + i] = rowBase >= 0 && x >= 0 && x < sx ? (data[rowBase + x] ?? AIR) : fill;
    }
  }
}
