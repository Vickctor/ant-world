import type { ViewFocus } from '../scene/ViewFocus';

/** The field's cells along a side, and how wide one is (mm): a good hand round the place seen. */
export const PARTING_CELLS = 96;
export const PARTING_CELL_MM = 5;
/** The leaves are seen through from this close to the place looked at, fully from that close (mm). */
const NEAR_MM = { from: 750, full: 330 } as const;

/**
 * Where the fallen leaves are seen through, for something crawls or lies under them (M7-05): a
 * small grid round the place looked at, written anew each frame. The grass itself never moves
 * for an ant; near the ground all of it is only drawn lower. Allocates nothing.
 */
export class PartingField {
  readonly cells = new Float32Array(PARTING_CELLS * PARTING_CELLS);
  /** The grid's corner (world mm). */
  x0 = 0;
  z0 = 0;
  /** The ground's height at the place looked at (mm). */
  groundY = 0;
  /** How near the camera is, 0 (the grass stands) … 1. */
  near = 0;
  /** How far all the grass here is drawn lower, to hide less, 0 … 1. */
  low = 0;
  /** One looks out from among the blades (M9-02). */
  among = false;
  #clean = true;

  /** Starts a frame's field for a camera looking at `focus`. */
  begin(focus: ViewFocus): void {
    const { from, full } = NEAR_MM;
    this.near = Math.min(1, Math.max(0, (from - focus.distance) / (from - full)));
    this.low = this.near;
    this.among = false;
    this.#lay(focus);
  }

  /**
   * Starts a frame's field for one who walks among the blades at `place` (M9-02): they stand at
   * their height.
   */
  beginAmong(place: { readonly x: number; readonly y: number; readonly z: number }): void {
    this.near = 1;
    this.low = 0;
    this.among = true;
    this.#lay(place);
  }

  /** Empties the grid and lays it round (`x`, `z`). */
  #lay({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): void {
    if (!this.#clean) this.cells.fill(0);
    this.#clean = true;
    this.groundY = y;
    const half = PARTING_CELLS / 2;
    this.x0 = (Math.round(x / PARTING_CELL_MM) - half) * PARTING_CELL_MM;
    this.z0 = (Math.round(z / PARTING_CELL_MM) - half) * PARTING_CELL_MM;
  }

  /** Bares what lies within `bareMm` of (`x`, `z`). */
  open(x: number, z: number, bareMm: number): void {
    if (this.near <= 0) return;
    const i1 = this.#cell(x + bareMm - this.x0);
    const j0 = this.#cell(z - bareMm - this.z0);
    const j1 = this.#cell(z + bareMm - this.z0);
    for (let j = j0; j <= j1; j++) {
      for (let i = this.#cell(x - bareMm - this.x0); i <= i1; i++) {
        const px = this.x0 + (i + 0.5) * PARTING_CELL_MM - x;
        const pz = this.z0 + (j + 0.5) * PARTING_CELL_MM - z;
        const bare = soft((1 - Math.hypot(px, pz) / bareMm) * 2);
        if (bare <= 0) continue;
        this.#clean = false;
        const o = j * PARTING_CELLS + i;
        this.cells[o] = Math.max(this.cells[o] ?? 0, bare);
      }
    }
  }

  /** How bare it is at (`x`, `z`), 0 … 1: the nearest cell's. */
  at(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / PARTING_CELL_MM);
    const j = Math.floor((z - this.z0) / PARTING_CELL_MM);
    if (i < 0 || j < 0 || i >= PARTING_CELLS || j >= PARTING_CELLS) return 0;
    return this.cells[j * PARTING_CELLS + i] ?? 0;
  }

  /** The cell `mm` from the corner; the rim stays empty, so nothing is bare beyond it. */
  #cell(mm: number): number {
    return Math.min(PARTING_CELLS - 2, Math.max(1, Math.floor(mm / PARTING_CELL_MM)));
  }
}

function soft(share: number): number {
  const s = Math.min(1, Math.max(0, share));
  return s * s * (3 - 2 * s);
}
