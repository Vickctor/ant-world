import type { Hashable, StateHasher } from '../core/StateHasher';
import type { ChamberPurpose } from '../world/Zone';

/** What a colony of some size needs before it grows on (content/balance/growth.ts). */
export type GrowthNeed =
  /** At least so many chambers for this purpose. */
  | { readonly kind: 'chamber'; readonly purpose: ChamberPurpose; readonly count: number }
  /** At least so many guards. */
  | { readonly kind: 'guards'; readonly count: number }
  /** The gatherers go to an area away from the nest. */
  | { readonly kind: 'grounds'; readonly count: 1 };

export interface GrowthLevel {
  /** The size the colony stops growing at without it. */
  readonly ants: number;
  /** The upgrade points it costs. */
  readonly points: number;
  readonly needs: readonly GrowthNeed[];
}

export interface GrowthBalance {
  readonly toldFrom: number;
  readonly heldAt: number;
  readonly levels: readonly GrowthLevel[];
}

/** The growth as the save holds it (schema 71). */
export interface SavedGrowth {
  readonly level: number;
  readonly settled: number;
}

const FROM_THE_START: SavedGrowth = { level: 0, settled: 0 };

/**
 * How far the colony has grown up (MJ-02, ADR-0144): the levels it has reached, and the size it
 * had before there were levels, which it keeps whatever it lacks.
 */
export class GrowthLevels implements Hashable {
  #level: number;
  #settled: number;

  constructor({ level, settled }: SavedGrowth = FROM_THE_START) {
    this.#level = level;
    this.#settled = settled;
  }

  get level(): number {
    return this.#level;
  }

  /** The next level's needs are seen to and paid for. */
  rise(): void {
    this.#level++;
  }

  /** The colony is `size` ants and young already: it is not held below that. */
  settle(size: number): void {
    this.#settled = size;
  }

  /** The level to reach next, or null after the last. */
  next({ levels }: GrowthBalance): GrowthLevel | null {
    return levels[this.#level] ?? null;
  }

  /** Whether the player is told of the next level's needs, with `size` ants and young. */
  told(size: number, balance: GrowthBalance): boolean {
    const next = this.next(balance);
    return next !== null && size >= next.ants * balance.toldFrom;
  }

  /** The laying the levels leave with `size` ants and young: 1 in full, 0 none. */
  layingFactor(size: number, balance: GrowthBalance): number {
    const next = this.next(balance);
    if (!next) return 1;
    const full = Math.max(next.ants, this.#settled);
    const over = (size - full) / (full * (balance.heldAt - 1));
    return 1 - Math.min(1, Math.max(0, over));
  }

  data(): SavedGrowth {
    return { level: this.#level, settled: this.#settled };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#level).uint32(this.#settled);
  }
}
