import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { AphidColony } from '../world/AphidColony';

/** How the tenders eat aphids (content/balance/aphids.ts `prey`). */
export interface AphidPreyBalance {
  /** Aphids on a plant above which some may be taken: the surplus. */
  readonly eatAbove: number;
  /** An aphid's fresh mass (mg). */
  readonly freshMg: number;
  /** The protein one aphid brings home (mg). */
  readonly proteinMg: number;
}

/** Whether the player lets the tenders eat aphids (the work split's choice). */
export interface EatChoice {
  readonly eatAphids: boolean;
}

/**
 * The tenders take some of their aphids home as protein (M5-02h, ADR-0102): when the player
 * lets them, while the protein meter is in trouble (below the colony card's „gondot okoz”),
 * from a plant holding more than `eatAbove` aphids, one aphid a trip. The rule of both the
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

  /** Whether the colony eats aphids now: the player lets it, and its protein is short. */
  hungry(colony: Colony, choice: EatChoice | null): boolean {
    return choice?.eatAphids === true && this.#needs.statusOf(colony, 'protein') !== 'ok';
  }

  /** How many aphids may be taken from `herd` now: its surplus while hungry, else none. */
  spare(colony: Colony, choice: EatChoice | null, herd: AphidColony | null): number {
    if (!herd || !this.hungry(colony, choice)) return 0;
    return Math.max(0, herd.count - this.#balance.eatAbove);
  }
}
