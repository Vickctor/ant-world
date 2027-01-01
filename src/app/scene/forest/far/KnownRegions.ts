import type { ForestPlots } from './forestPlots';

/** Once the place looked at has moved this share of a region, the nearest are worked out anew. */
const MOVED_SHARE = 0.5;

interface Near {
  readonly region: number;
  gap: number;
}

/**
 * The 20 m forest's regions an ant has been in, and which of them lie nearest to the place looked
 * at (M8-28): only those have their floor drawn in full, so a far-ranging colony costs no more
 * than a small one.
 */
export class KnownRegions {
  readonly #plots: Pick<ForestPlots, 'corner' | 'regionMm'>;
  readonly #most: number;
  readonly #known: Near[] = [];
  #x = Number.NaN;
  #z = Number.NaN;
  #stale = false;

  /** At most `most` regions have their floor drawn. */
  constructor(plots: Pick<ForestPlots, 'corner' | 'regionMm'>, most: number) {
    this.#plots = plots;
    this.#most = most;
  }

  add(region: number): void {
    this.#known.push({ region, gap: 0 });
    this.#stale = true;
  }

  /** The nearest regions to (x, z), the nearest first; null while they are the same as before. */
  nearest(x: number, z: number): readonly number[] | null {
    const moved = Math.hypot(x - this.#x, z - this.#z);
    if (!this.#stale && moved < this.#plots.regionMm * MOVED_SHARE) return null;
    this.#stale = false;
    this.#x = x;
    this.#z = z;
    const half = this.#plots.regionMm / 2;
    for (const near of this.#known) {
      const [left, back] = this.#plots.corner(near.region);
      near.gap = Math.hypot(left + half - x, back + half - z);
    }
    this.#known.sort((a, b) => a.gap - b.gap || a.region - b.region);
    return this.#known.slice(0, this.#most).map(({ region }) => region);
  }
}
