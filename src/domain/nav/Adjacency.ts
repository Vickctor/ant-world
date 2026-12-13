/**
 * A graph's neighbours as one bit mask per cell (docs/ARCHITECTURE.md "Navigáció"): bit k of
 * `masks[c]` says that cell `c + deltas[k]` is a walkable neighbour, reached at step cost
 * `costs[k]`. Distance fields and path steps read these flat arrays instead of asking the
 * graph cell by cell, and a graph updates only the masks around a change: no row shifts, no
 * allocation. At most 32 directions (the voxel slice uses 18, the surface 8).
 */
export class Adjacency {
  readonly masks: Uint32Array;
  /** Cell index offset of each direction. */
  readonly deltas: Int32Array;
  readonly costs: Uint8Array;

  constructor(cellCount: number, deltas: readonly number[], costs: readonly number[]) {
    if (deltas.length !== costs.length || deltas.length > 32) {
      throw new RangeError('Adjacency needs one cost per direction, at most 32 directions');
    }
    this.masks = new Uint32Array(cellCount);
    this.deltas = Int32Array.from(deltas);
    this.costs = Uint8Array.from(costs);
  }

  /** Writes cell's neighbours and their step costs; returns how many. */
  read(cell: number, outCells: Int32Array, outCosts: Uint8Array): number {
    let mask = this.masks[cell] ?? 0;
    let n = 0;
    while (mask !== 0) {
      const low = mask & -mask;
      const k = 31 - Math.clz32(low);
      mask ^= low;
      outCells[n] = cell + (this.deltas[k] ?? 0);
      outCosts[n] = this.costs[k] ?? 0;
      n++;
    }
    return n;
  }
}
