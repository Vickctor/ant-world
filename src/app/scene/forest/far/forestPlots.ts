import type { SeededRng } from '@domain/core/SeededRng';
import type { BigForest, BigForestLayout, BigTree } from '@domain/world/BigForest';
import type { ForestSpot } from '@domain/world/ForestLayout';

/** What stands in one of the 20 m forest's 50 cm regions. */
export interface ForestPlot extends Pick<BigForestLayout, 'saplings' | 'bushes' | 'stones'> {
  readonly trees: readonly BigTree[];
}

const EMPTY: ForestPlot = { trees: [], saplings: [], bushes: [], stones: [] };

/** The 20 m forest's things by the region their foot is in (M7-02c3). */
export class ForestPlots {
  readonly side: number;
  readonly regionMm: number;
  /** Every big tree of the forest. */
  readonly trees: readonly BigTree[];
  readonly #halfMm: number;
  readonly #plots = new Map<number, { [K in keyof ForestPlot]: ForestPlot[K][number][] }>();

  constructor(forest: BigForest) {
    this.regionMm = forest.blueprint.regionMm;
    this.#halfMm = forest.halfMm;
    this.side = Math.round(forest.blueprint.sizeMm / this.regionMm);
    this.trees = forest.layout.trees;
    const { trees, saplings, bushes, stones } = forest.layout;
    for (const tree of trees) this.#plotOf(tree).trees.push(tree);
    for (const sapling of saplings) this.#plotOf(sapling).saplings.push(sapling);
    for (const bush of bushes) this.#plotOf(bush).bushes.push(bush);
    for (const stone of stones) this.#plotOf(stone).stones.push(stone);
  }

  at(region: number): ForestPlot {
    return this.#plots.get(region) ?? EMPTY;
  }

  /** The corner of `region` with the least x and z (mm). */
  corner(region: number): readonly [number, number] {
    return [
      (region % this.side) * this.regionMm - this.#halfMm,
      Math.floor(region / this.side) * this.regionMm - this.#halfMm,
    ];
  }

  /** `count` spots at random in `region`, clear of its big trees. */
  scatter(region: number, count: number, rng: SeededRng): ForestSpot[] {
    const [x0, z0] = this.corner(region);
    const { trees } = this.at(region);
    const out: ForestSpot[] = [];
    // A part of a thing is one at that chance, so few things per region still average out.
    const n = Math.floor(count + rng.float());
    for (let i = 0; i < n; i++) {
      const x = x0 + rng.float() * this.regionMm;
      const z = z0 + rng.float() * this.regionMm;
      const seed = rng.int(0x7fffffff);
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.radiusMm)) continue;
      out.push({ x, z, radiusMm: 0, seed });
    }
    return out;
  }

  #plotOf({ x, z }: { readonly x: number; readonly z: number }) {
    const at = (v: number) =>
      Math.min(this.side - 1, Math.max(0, Math.floor((v + this.#halfMm) / this.regionMm)));
    const region = at(z) * this.side + at(x);
    let plot = this.#plots.get(region);
    if (!plot) {
      plot = { trees: [], saplings: [], bushes: [], stones: [] };
      this.#plots.set(region, plot);
    }
    return plot;
  }
}
