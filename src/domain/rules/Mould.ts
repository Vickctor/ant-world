import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** The mould's numbers (content/balance/mould.ts). */
export interface MouldBalance {
  readonly wetFrom: number;
  readonly staleMgPerAnt: number;
  readonly leastStaleMg: number;
  readonly seedMg: number;
  readonly ratePerBioDay: number;
  readonly capMgPerAnt: number;
  readonly leastCapMg: number;
  readonly quarantine: { readonly spread: number; readonly pace: number };
}

/** From this much waste in the nest (mg) on, `workers` ants' waste breeds mould. */
export function mouldyWasteFrom(workers: number, balance: MouldBalance): number {
  return Math.max(balance.leastStaleMg, workers * balance.staleMgPerAnt);
}

/**
 * Mould (M10-03, ADR-0134): a waterlogged chamber or piled up waste breeds it. It grows
 * logistically on the protein in store and lies among the nest's waste, so the cleaners carry
 * it out. Where nothing breeds it, it only waits to be carried out. The logistic curve is taken
 * in closed form, so a long step grows what many short ones grow.
 */
export class Mould implements Rule {
  readonly id = 'mould';
  readonly #balance: MouldBalance;

  constructor(balance: MouldBalance) {
    if (!(balance.seedMg > 0 && balance.ratePerBioDay >= 0)) {
      throw new RangeError('Bad mould balance');
    }
    this.#balance = balance;
  }

  apply(context: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0 || !this.#breeds(context)) return;
    const { colony, events } = context;
    const { waste, stores } = colony;
    const { seedMg, ratePerBioDay, capMgPerAnt, leastCapMg, quarantine } = this.#balance;
    if (waste.mouldMg <= 0) {
      waste.grow(seedMg);
      events.emit({ type: 'MouldAppeared' });
      return;
    }
    const cap = Math.max(leastCapMg, colony.workers * capMgPerAnt);
    const now = waste.mouldMg;
    if (now >= cap) return;
    const rate = ratePerBioDay * (colony.quarantine ? quarantine.spread : 1);
    const next = cap / (1 + (cap / now - 1) * Math.exp((-rate * dtBio) / MS_PER_DAY));
    const grown = next - now;
    waste.grow(grown);
    stores.withdraw('protein', mg(Math.min(grown, stores.amount('protein'))));
  }

  #breeds({ colony, climate }: RuleContext): boolean {
    const { wetFrom } = this.#balance;
    // What lies in a chamber of its own breeds none on the food (M8-24).
    if (colony.waste.looseMg > mouldyWasteFrom(colony.workers, this.#balance)) return true;
    const zones = climate?.zoneMoisture;
    if (!zones) return false;
    for (let z = 0; z < zones.length; z++) if ((zones[z] ?? 0) >= wetFrom) return true;
    return false;
  }
}
