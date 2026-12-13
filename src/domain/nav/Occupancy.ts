import type { RegionId } from '../world/Region';

/**
 * How many ants stand on, or walk to, each navigation cell (M1-11, docs/ARCHITECTURE.md
 * "Torlódás"): an ant counts in its target cell while it walks, in its own cell while it
 * stands. A cell is full at `capacity`; the route follower then steps aside or waits its turn.
 * Derived from the ants' cells, so the save does not hold it: a load counts again.
 */
export class Occupancy {
  readonly capacity: number;
  readonly #counts: Uint8Array[];

  /** `cellCounts`: the cells of each region's graph, by region id. */
  constructor(cellCounts: readonly number[], capacity: number) {
    if (!(capacity >= 1)) throw new RangeError(`Bad cell capacity ${capacity}`);
    this.capacity = capacity;
    this.#counts = cellCounts.map((n) => new Uint8Array(n));
  }

  count(region: RegionId, cell: number): number {
    return this.#counts[region]?.[cell] ?? 0;
  }

  /** Whether one more ant fits on `cell`. */
  free(region: RegionId, cell: number): boolean {
    return this.count(region, cell) < this.capacity;
  }

  enter(region: RegionId, cell: number): void {
    const counts = this.#counts[region];
    if (!counts || cell < 0 || cell >= counts.length) return;
    counts[cell] = Math.min(255, (counts[cell] ?? 0) + 1);
  }

  leave(region: RegionId, cell: number): void {
    const counts = this.#counts[region];
    if (!counts || cell < 0 || cell >= counts.length) return;
    counts[cell] = Math.max(0, (counts[cell] ?? 0) - 1);
  }

  /** Nobody anywhere. */
  clear(): void {
    for (const counts of this.#counts) counts.fill(0);
  }
}
