import type { NavSpace } from '../nav/NavSpace';
import type { VoxelGridView } from '../soil/VoxelGrid';
import { SoilSurface } from './SoilSurface';

/** This near the top (mm) she steps out of the shaft; she comes in this deep. */
const LIP_MM = 1.5;
const IN_MM = 3;
/** The plug reaches this deep while the entrance is shut (mm). */
const PLUG_MM = 7;
/** The shaft's wall is felt for in steps of this (mm). */
const FEEL_MM = 0.25;
/** The crowd's cell she is by is looked for this far (voxels). */
const CELL_SEARCH = 2;

/**
 * The free walk inside the nest (M9-03): on the floor, the walls and the ceiling alike, wherever
 * she heads. Allocates nothing.
 */
export class NestWalk {
  readonly #grid: VoxelGridView;
  readonly #nav: Pick<NavSpace, 'nearestWalkable' | 'anchor'>;
  readonly #surface: SoilSurface;
  /** How far back the shafts' middle lies (nest mm). */
  readonly #shaftZ: number;
  readonly #last = new Float32Array(6);

  constructor(
    grid: VoxelGridView,
    nav: Pick<NavSpace, 'nearestWalkable' | 'anchor'>,
    shaftZ: number,
  ) {
    this.#grid = grid;
    this.#nav = nav;
    this.#surface = new SoilSurface(grid);
    this.#shaftZ = shaftZ;
  }

  /** Walks `mm` along the unit `dir`; `shut`: the entrance is plugged. */
  step(frame: Float32Array, dir: Float32Array, mm: number, shut: boolean): void {
    const last = this.#last;
    for (let k = 0; k < 6; k++) last[k] = frame[k] ?? 0;
    for (let k = 0; k < 3; k++) frame[k] = (frame[k] ?? 0) + (dir[k] ?? 0) * mm;
    if (this.#surface.settle(frame) && !(shut && this.#depth(frame) < PLUG_MM)) return;
    frame.set(last);
    // The soil may have come or gone under her as she stood: back to where an ant can stand.
    if (this.#surface.settle(frame)) return;
    const cell = this.cellBy(frame);
    if (cell < 0) return;
    this.#nav.anchor(cell, frame, 0);
    this.#surface.settle(frame);
  }

  /** Whether she has climbed out at the top of the shaft. */
  isOut(frame: Float32Array, dir: Float32Array, mm: number): boolean {
    if (mm <= 0 || this.#depth(frame) > LIP_MM) return false;
    return (dir[1] ?? 0) > 0 || (frame[4] ?? 0) > 0.5;
  }

  /** The column of the slice she is in. */
  columnOf(frame: Float32Array): number {
    return Math.floor((frame[0] ?? 0) / this.#grid.voxelMm);
  }

  /**
   * Puts her in the mouth of the shaft at column `xVoxel`, on the wall towards the unit
   * (sx, sz) from its middle.
   */
  enter(frame: Float32Array, sx: number, sz: number, xVoxel: number): void {
    const y = this.#grid.sy * this.#grid.voxelMm - IN_MM;
    const x = (xVoxel + 0.5) * this.#grid.voxelMm;
    const z = this.#shaftZ;
    const most = 4 * this.#grid.voxelMm;
    let out = 0;
    while (out < most && this.#surface.density(x + sx * out, y, z + sz * out) < 0.5) out += FEEL_MM;
    frame[0] = x + sx * out;
    frame[1] = y;
    frame[2] = z + sz * out;
    this.#surface.settle(frame);
  }

  cellBy(frame: Float32Array): number {
    const { voxelMm } = this.#grid;
    // From a little off the wall, so it is an open voxel.
    const at = (k: number) =>
      Math.floor(((frame[k] ?? 0) + (frame[k + 3] ?? 0) * voxelMm * 0.4) / voxelMm);
    return this.#nav.nearestWalkable(at(0), at(1), at(2), CELL_SEARCH);
  }

  #depth(frame: Float32Array): number {
    return this.#grid.sy * this.#grid.voxelMm - (frame[1] ?? 0);
  }
}
