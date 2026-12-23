import type { ViewFocus } from '../scene/ViewFocus';

/** The field's cells along a side, and how wide one is (mm): a good hand round the place seen. */
export const PARTING_CELLS = 96;
export const PARTING_CELL_MM = 5;
/** Floats of a cell: the push along x and z (−1 … 1), how far the grass bows, what lies bare. */
export const PARTING_CHANNELS = 4;
/** The grass gives way from this close to the place looked at, fully from that close (mm). */
const NEAR_MM = { from: 750, full: 330 } as const;
/** Blades up to this tall stand before what the camera looks at past them (mm). */
const BLADE_MM = 19;
/** The strip opened towards the camera is at most this long (mm). */
const STRIP_MM = 48;

/** How wide the grass opens round something (mm), and how wide the leaves over it (mm). */
export interface Opening {
  readonly radiusMm: number;
  readonly bareMm: number;
}

/**
 * Where the grass and the fallen leaves give way to what crawls and lies among them (M7-05):
 * a small grid round the place looked at, written anew each frame. Round each thing, and in a
 * strip from it towards the camera, the blades bow and lean aside. Far from the ground it is
 * empty: from there the lawn is a lawn. Allocates nothing.
 */
export class PartingField {
  readonly cells = new Float32Array(PARTING_CELLS * PARTING_CELLS * PARTING_CHANNELS);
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
  #stripX = 0;
  #stripZ = 0;
  #clean = true;

  /** Starts a frame's field for a camera at (`eyeX`, `eyeY`, `eyeZ`) looking at `focus`. */
  begin(focus: ViewFocus, eyeX: number, eyeY: number, eyeZ: number): void {
    const { from, full } = NEAR_MM;
    this.near = Math.min(1, Math.max(0, (from - focus.distance) / (from - full)));
    this.low = this.near;
    this.among = false;
    this.#lay(focus);
    const dx = eyeX - focus.x;
    const dz = eyeZ - focus.z;
    const level = Math.max(1, Math.hypot(dx, dz));
    const strip = Math.min(STRIP_MM, (BLADE_MM * level) / Math.max(1, eyeY - focus.y));
    this.#stripX = (dx / level) * strip;
    this.#stripZ = (dz / level) * strip;
  }

  /**
   * Starts a frame's field for one who walks among the blades at `place` (M9-02): they stand at
   * their height, and give way only right where she pushes through.
   */
  beginAmong(place: { readonly x: number; readonly y: number; readonly z: number }): void {
    this.near = 1;
    this.low = 0;
    this.among = true;
    this.#lay(place);
    this.#stripX = 0;
    this.#stripZ = 0;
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

  /** Opens the grass round (`x`, `z`); `share`: how far it does (0 … 1). */
  open(x: number, z: number, { radiusMm, bareMm }: Opening, share = 1): void {
    if (this.near <= 0 || share <= 0) return;
    const ex = x + this.#stripX;
    const ez = z + this.#stripZ;
    const i0 = this.#cell(Math.min(x, ex) - radiusMm - this.x0);
    const i1 = this.#cell(Math.max(x, ex) + radiusMm - this.x0);
    const j0 = this.#cell(Math.min(z, ez) - radiusMm - this.z0);
    const j1 = this.#cell(Math.max(z, ez) + radiusMm - this.z0);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) this.#give(i, j, x, z, radiusMm, bareMm, share);
    }
  }

  /** The field at (`x`, `z`), channel `k`: the nearest cell's. */
  at(x: number, z: number, k: number): number {
    const i = Math.floor((x - this.x0) / PARTING_CELL_MM);
    const j = Math.floor((z - this.z0) / PARTING_CELL_MM);
    if (i < 0 || j < 0 || i >= PARTING_CELLS || j >= PARTING_CELLS) return 0;
    return this.cells[(j * PARTING_CELLS + i) * PARTING_CHANNELS + k] ?? 0;
  }

  /** One cell gives way to the thing at (`x`, `z`), as far as it lies near it or its strip. */
  #give(
    i: number,
    j: number,
    x: number,
    z: number,
    radiusMm: number,
    bareMm: number,
    share: number,
  ): void {
    const px = this.x0 + (i + 0.5) * PARTING_CELL_MM - x;
    const pz = this.z0 + (j + 0.5) * PARTING_CELL_MM - z;
    const sx = this.#stripX;
    const sz = this.#stripZ;
    const along = (px * sx + pz * sz) / Math.max(1e-6, sx * sx + sz * sz);
    const t = Math.min(1, Math.max(0, along));
    const ax = px - sx * t;
    const az = pz - sz * t;
    const away = Math.hypot(ax, az);
    const bow = share * soft(1 - away / radiusMm);
    if (bow <= 0) return;
    this.#clean = false;
    const cells = this.cells;
    const o = (j * PARTING_CELLS + i) * PARTING_CHANNELS;
    const lean = bow / Math.max(1, away);
    // Between two ants the blades are pushed both ways and stay; they bow as for the nearer one.
    cells[o] = unit((cells[o] ?? 0) + ax * lean);
    cells[o + 1] = unit((cells[o + 1] ?? 0) + az * lean);
    cells[o + 2] = Math.max(cells[o + 2] ?? 0, bow);
    const bare = share * soft((1 - Math.hypot(px, pz) / bareMm) * 2);
    cells[o + 3] = Math.max(cells[o + 3] ?? 0, bare);
  }

  /** The cell `mm` from the corner; the rim stays empty, so beyond it nothing bows. */
  #cell(mm: number): number {
    return Math.min(PARTING_CELLS - 2, Math.max(1, Math.floor(mm / PARTING_CELL_MM)));
  }
}

function soft(share: number): number {
  const s = Math.min(1, Math.max(0, share));
  return s * s * (3 - 2 * s);
}

function unit(value: number): number {
  return Math.min(1, Math.max(-1, value));
}
