import type { Rng } from '../core/Rng';
import type { ForestRegions } from './ForestRegions';

/**
 * Where food falls (content/balance/food.ts `far`, M7-02c2b) or insects come (content/balance/
 * prey.ts `far`, M7-02c2c1) in the 20 m forest.
 */
export interface BandBalance {
  /** A share of the clearing's chance at full strength. */
  readonly chance: number;
  /** This many explored regions beyond the fine forest give full strength… */
  readonly fullRegions: number;
  /** …and things come this far round them at most (mm). */
  readonly bandMm: number;
  /** Spots tried before the slot brings nothing. */
  readonly tries: number;
}

/** The 20 m forest's coarse cells: which are free to lie on (radius 0: the cell itself). */
export interface FarCells {
  nearestWalkable(x: number, z: number, radius: number): number;
}

/**
 * The band of the 20 m forest where food falls (M7-02c2b, ADR-0098) and insects come
 * (M7-02c2c1, ADR-0099): round the regions the ants have been to, about a metre beyond them, so
 * the scouts come upon them on their walks and the forest the colony knows feeds it. Nothing
 * comes while no region beyond the fine forest is known; the more of them, the more, up to
 * `fullRegions`.
 */
export class ExploredBand {
  readonly #cells: FarCells;
  readonly #balance: BandBalance;
  readonly #middle = new Float64Array(2);
  readonly #innerHalfMm: number;
  readonly #spot = { x: 0, z: 0 };

  constructor(cells: FarCells, balance: BandBalance, innerHalfMm: number) {
    this.#cells = cells;
    this.#balance = balance;
    this.#innerHalfMm = innerHalfMm;
  }

  /** How strongly things come, 0 … 1: by the explored regions beyond the fine forest. */
  strength(regions: ForestRegions | null): number {
    if (!regions || regions.count === 0) return 0;
    return Math.min(1, regions.count / this.#balance.fullRegions);
  }

  /** The chance a slot brings one here, as a share of the clearing's. */
  get chance(): number {
    return this.#balance.chance;
  }

  /** A free spot in the band, or null when the tries met none (the result is reused). */
  spot(rng: Rng, regions: ForestRegions): { readonly x: number; readonly z: number } | null {
    const reach = regions.regionMm / 2 + this.#balance.bandMm;
    for (let t = 0; t < this.#balance.tries; t++) {
      const k = nthOuter(regions, rng.int(regions.count));
      if (k < 0) return null;
      regions.middle(k, this.#middle);
      const x = (this.#middle[0] ?? 0) + (rng.float() * 2 - 1) * reach;
      const z = (this.#middle[1] ?? 0) + (rng.float() * 2 - 1) * reach;
      if (Math.max(Math.abs(x), Math.abs(z)) < this.#innerHalfMm) continue;
      if (this.#cells.nearestWalkable(x, z, 0) < 0) continue;
      this.#spot.x = x;
      this.#spot.z = z;
      return this.#spot;
    }
    return null;
  }
}

/** The `n`th explored region beyond the fine forest, in index order; −1 past the last. */
function nthOuter(regions: ForestRegions, n: number): number {
  let left = n;
  const total = regions.side * regions.side;
  for (let k = 0; k < total; k++) {
    if (regions.isInner(k) || !regions.explored(k)) continue;
    if (left === 0) return k;
    left--;
  }
  return -1;
}
