import type { Rng } from '../core/Rng';
import type { RegionId } from '../world/Region';

/** The cells an insect walks over open ground on: the fine forest's, or the 20 m forest's. */
export interface PreyCells {
  cellAt(x: number, z: number): number;
  isWalkable(cell: number): boolean;
  clearLine(from: number, to: number): boolean;
  centreOf(cell: number): { readonly x: number; readonly z: number };
  nearestWalkable(x: number, z: number, radius: number): number;
}

/** A ground's limits and the insects' rules on it (mm). */
export interface PreyGroundShape {
  /** Half the ground's side. */
  readonly halfMm: number;
  /** Half the side of the hole in its middle (the 20 m forest's fine forest); 0: none. */
  readonly holeHalfMm: number;
  readonly edgeMarginMm: number;
  readonly entranceClearMm: number;
  readonly attempts: number;
  readonly entrance: { readonly x: number; readonly z: number };
}

/** How far (cells) round a drawn point a free cell may be, after an absence. */
const RESEAT_SEARCH_CELLS = 6;
/** Where an insect at the hole's edge turns to: this many times as far out. */
const OUTWARD = 3;
/** In the 20 m forest an insect is put back no farther than this from its way in (mm). */
const NEAR_ENTRY_MM = 1_000;
const ORIGIN = { x: 0, z: 0 } as const;

/**
 * The ground an insect walks on (MS-08; M7-02c2c1, ADR-0099): the fine 2 m forest, or the
 * 20 m forest's coarse grid round it. An insect never leaves its own: the one in the 20 m forest
 * keeps out of the fine forest (its hole) as out of the forest's edge.
 */
export class PreyGround {
  readonly region: RegionId;
  readonly cells: PreyCells;
  readonly #shape: PreyGroundShape;
  readonly #inward = { x: 0, z: 0 };

  constructor(region: RegionId, cells: PreyCells, shape: PreyGroundShape) {
    this.region = region;
    this.cells = cells;
    this.#shape = shape;
  }

  /** Off the ground's edge, or into its hole. */
  atEdge(x: number, z: number): boolean {
    const { halfMm, holeHalfMm, edgeMarginMm } = this.#shape;
    const half = halfMm - edgeMarginMm;
    if (Math.abs(x) > half || Math.abs(z) > half) return true;
    return holeHalfMm > 0 && Math.max(Math.abs(x), Math.abs(z)) < holeHalfMm + edgeMarginMm;
  }

  /** On the ground, off its edge, and not in the ants' doorway. */
  roomAt(x: number, z: number): boolean {
    const { entrance, entranceClearMm } = this.#shape;
    return !this.atEdge(x, z) && Math.hypot(x - entrance.x, z - entrance.z) >= entranceClearMm;
  }

  /** Where an insect at (x, z) by an edge turns to: the middle, or out of the hole. */
  inward(x: number, z: number): { readonly x: number; readonly z: number } {
    const out = this.#inward;
    const hole = this.#shape.holeHalfMm;
    const nearHole = hole > 0 && Math.max(Math.abs(x), Math.abs(z)) < this.#shape.halfMm / 2;
    out.x = nearHole ? x * OUTWARD : 0;
    out.z = nearHole ? z * OUTWARD : 0;
    return out;
  }

  /** The free cell at (x, z) reachable in a straight line from `from`, or −1. */
  lineTo(from: number, x: number, z: number): number {
    const to = this.cells.cellAt(x, z);
    if (to === from || !this.cells.isWalkable(to) || !this.cells.clearLine(from, to)) return -1;
    return to;
  }

  /**
   * A free cell anywhere on the ground, or `fallback` (its way in) when the tries met none. In
   * the 20 m forest it stays within `NEAR_ENTRY_MM` of its way in: it came to the band the
   * colony knows.
   */
  anywhere(rng: Rng, fallback: number): number {
    const half = this.#shape.halfMm - this.#shape.edgeMarginMm;
    const far = this.#shape.holeHalfMm > 0;
    const span = far ? NEAR_ENTRY_MM : half;
    const middle = far ? this.cells.centreOf(fallback) : ORIGIN;
    for (let attempt = 0; attempt < this.#shape.attempts; attempt++) {
      const x = middle.x + (rng.float() * 2 - 1) * span;
      const z = middle.z + (rng.float() * 2 - 1) * span;
      if (!this.roomAt(x, z)) continue;
      const cell = this.cells.nearestWalkable(x, z, RESEAT_SEARCH_CELLS);
      if (cell >= 0) return cell;
    }
    return fallback;
  }
}
