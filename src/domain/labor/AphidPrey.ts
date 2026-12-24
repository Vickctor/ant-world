import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { AphidColony } from '../world/AphidColony';

/** How the tenders eat aphids (content/balance/aphids.ts `prey`). */
export interface AphidPreyBalance {
  /** Aphids on a plant above which some may be taken: the surplus. */
  readonly eatAbove: number;
  /** The same while the sugar is in plenty (M10-05); `eatAbove` where left out. */
  readonly eatAboveSweet?: number;
  /** An aphid's fresh mass (mg). */
  readonly freshMg: number;
  /** The protein one aphid brings home (mg). */
  readonly proteinMg: number;
}

/** Which plants' aphids the player lets the tenders eat (M10-05). */
export interface EatChoice {
  eatsAt(plant: number): boolean;
}

/**
 * The tenders take some of their aphids home as protein (M5-02h, ADR-0102): when the player
 * lets them at that plant, while the protein meter is in trouble (below the colony card's
 * „gondot okoz”), from a colony holding more than `eatAbove` aphids (`eatAboveSweet` with sugar
 * in plenty), one aphid a trip. The rule of both the
 * walking tenders (`Tending`) and the time-away labour (`AwayWork`); it keeps nothing, so a
 * loaded game asks it as one that never stopped.
 */
export class AphidPrey {
  readonly #needs: NeedsEvaluator;
  readonly #balance: AphidPreyBalance;

  constructor(needs: NeedsEvaluator, balance: AphidPreyBalance) {
    this.#needs = needs;
    this.#balance = balance;
  }

  get proteinMg(): number {
    return this.#balance.proteinMg;
  }

  /** What of an aphid is not eaten (mg): left in the nest as waste. */
  get wasteMg(): number {
    return Math.max(0, this.#balance.freshMg - this.#balance.proteinMg);
  }

  /**
   * How many aphids may be taken from `herd` now: its surplus, when the player lets them be
   * eaten there and the protein is short; else none.
   */
  spare(colony: Colony, choice: EatChoice | null, herd: AphidColony | null): number {
    if (!herd || !choice?.eatsAt(herd.plant)) return 0;
    if (this.#needs.statusOf(colony, 'protein') === 'ok') return 0;
    const { eatAbove, eatAboveSweet = eatAbove } = this.#balance;
    const sweet = this.#needs.statusOf(colony, 'sugar') === 'ok';
    return Math.max(0, herd.count - (sweet ? eatAboveSweet : eatAbove));
  }
}
