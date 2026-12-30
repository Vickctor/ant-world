import type { Colony } from '../colony/Colony';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { SurplusLedger } from '../projects/SurplusLedger';
import type { Rule, RuleContext } from './Rule';

/** How a plenty of sugar works (content/balance/plenty.ts). */
export interface PlentyBalance {
  readonly fullBioDays: number;
  readonly eatsMore: number;
  readonly laysMore: number;
  readonly buildsMore: number;
  readonly toldFrom: number;
}

/**
 * Plenty of sugar (M8-25, ADR-0172): with more than it keeps back, the colony eats more of it,
 * the queen lays more and the upgrades get on faster. In the autumn and winter it saves
 * instead. It has no state: everything is read from the stores.
 *
 * The extra meals never touch what the colony keeps back. The surplus falls evenly while the
 * plenty is whole, then in proportion to itself, so one long step eats what many short ones do.
 */
export class SugarPlenty implements Rule {
  readonly id = 'plenty';
  readonly #ledger: SurplusLedger;
  readonly #balance: PlentyBalance;
  readonly #keepBioDays: number;

  /** `keepBioDays`: how many days of its use the ledger keeps back. */
  constructor(ledger: SurplusLedger, balance: PlentyBalance, keepBioDays: number) {
    if (!(balance.fullBioDays > 0 && balance.eatsMore >= 0 && keepBioDays > 0)) {
      throw new RangeError('Bad plenty balance');
    }
    this.#ledger = ledger;
    this.#balance = balance;
    this.#keepBioDays = keepBioDays;
  }

  /** How whole the plenty is now: 0 (none) … 1. */
  shareOf(colony: Colony): number {
    if (colony.hoarding) return 0;
    const whole = this.#wholeMg(colony);
    return whole > 0 ? Math.min(1, this.#ledger.surplusMg(colony, 'sugar') / whole) : 0;
  }

  /** Whether there is enough of it to tell the player. */
  told(colony: Colony): boolean {
    return this.shareOf(colony) >= this.#balance.toldFrom;
  }

  /** The queen's laying, times this. */
  laying(colony: Colony): number {
    return 1 + this.#balance.laysMore * this.shareOf(colony);
  }

  /** The workers' time for the upgrade under way, times this. */
  building(colony: Colony): number {
    return 1 + this.#balance.buildsMore * this.shareOf(colony);
  }

  apply({ colony }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0 || !(this.shareOf(colony) > 0)) return;
    const whole = this.#wholeMg(colony);
    const surplus = this.#ledger.surplusMg(colony, 'sugar');
    const { eatsMore, fullBioDays } = this.#balance;
    // In the cold the colony burns less of this too (`Colony.appetite`, M4-02).
    const perDay = (eatsMore * colony.appetite * whole) / fullBioDays;
    if (!(perDay > 0)) return;
    const days = dtBio / MS_PER_DAY;
    const evenDays = Math.min(days, Math.max(0, surplus - whole) / perDay);
    const from = surplus - evenDays * perDay;
    const left = from * Math.exp((-(days - evenDays) * perDay) / whole);
    colony.stores.withdraw('sugar', mg(surplus - left));
  }

  /** The surplus (mg) that makes the plenty whole. */
  #wholeMg(colony: Colony): number {
    return (this.#ledger.keptMg(colony, 'sugar') * this.#balance.fullBioDays) / this.#keepBioDays;
  }
}
