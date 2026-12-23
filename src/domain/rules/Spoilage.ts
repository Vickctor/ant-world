import type { Resource } from '../colony/Stores';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** What spoils in the nest, and how fast (content/balance/waste.ts). */
export interface SpoilageBalance {
  /** The stores that spoil: food above a full meter does (sugar keeps). */
  readonly spoils: readonly Resource[];
  /** A store's meter is full at this many days of the colony's use. */
  readonly fullBioDays: number;
  /** Half of what lies above a full meter spoils in this many biological days. */
  readonly halfLifeBioDays: number;
  /** Waste (mg) a mg of spoiled food leaves in the nest. */
  readonly wastePerMg: number;
}

/**
 * Food the colony cannot use in time spoils (M1-10, ADR-0028): what lies in a store above a
 * full meter (`fullBioDays` of today's use) decays with a half-life and becomes waste in the
 * nest, which the cleaners carry out. Sugar keeps; protein (dead insects, seeds) rots.
 *
 * Within a step the full level is constant, and the excess decays exponentially, so one long
 * step gives what many short ones give.
 */
export class Spoilage implements Rule {
  readonly id = 'spoilage';
  readonly #balance: SpoilageBalance;
  readonly #rate: number;

  constructor(balance: SpoilageBalance) {
    if (!(balance.halfLifeBioDays > 0)) throw new RangeError('Spoilage needs a half-life');
    if (!(balance.wastePerMg >= 0)) throw new RangeError('Bad waste per spoiled mg');
    this.#balance = balance;
    this.#rate = Math.LN2 / balance.halfLifeBioDays;
  }

  apply({ colony, species }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const { population, stores, waste } = colony;
    const days = dtBio / MS_PER_DAY;
    const kept = Math.exp((-this.#rate * days) / colony.projects.skills.keeps);
    for (const resource of this.#balance.spoils) {
      const full = species.dailyUse(population, colony.brood, resource) * this.#balance.fullBioDays;
      const excess = stores.amount(resource) - full;
      if (!(excess > 0)) continue;
      const spoiled = stores.withdraw(resource, mg(excess * (1 - kept)));
      waste.add(spoiled * this.#balance.wastePerMg);
    }
  }
}
