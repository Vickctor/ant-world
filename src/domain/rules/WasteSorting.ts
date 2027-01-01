import { type BioMs, MS_PER_HOUR } from '../core/units';
import { serves, type Zone } from '../world/Zone';
import type { Rule, RuleContext } from './Rule';

/** How fast the ants carry the waste into its chamber (content/balance/waste.ts). */
export interface SortingBalance {
  readonly mgPerWorkerBioHour: number;
  /** More of them than this get in each other's way. */
  readonly mostWorkers: number;
}

/**
 * With a waste chamber (M8-24, ADR-0183) the ants carry the waste there from beside the food;
 * without one any more, back again. The cleaners take it out to the midden from there as well.
 */
export class WasteSorting implements Rule {
  readonly id = 'wasteSorting';
  readonly #zones: readonly Zone[];
  readonly #balance: SortingBalance;

  /** `zones`: the nest's zones by id, the same array as chambers are dug. */
  constructor(zones: readonly Zone[], balance: SortingBalance) {
    if (!(balance.mgPerWorkerBioHour > 0 && balance.mostWorkers > 0)) {
      throw new RangeError('Bad waste sorting balance');
    }
    this.#zones = zones;
    this.#balance = balance;
  }

  apply({ colony }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const { waste, workers } = colony;
    const kept = hasWasteChamber(this.#zones);
    if (!kept && waste.apartMg <= 0) return;
    const { mgPerWorkerBioHour, mostWorkers } = this.#balance;
    const loadMg = (Math.min(mostWorkers, workers) * mgPerWorkerBioHour * dtBio) / MS_PER_HOUR;
    if (kept) waste.setApart(loadMg);
    else waste.bringBack(loadMg);
  }
}

/** Whether the nest has a chamber for the waste now. */
export function hasWasteChamber(zones: readonly Zone[]): boolean {
  for (const zone of zones) if (serves(zone, 'waste')) return true;
  return false;
}
