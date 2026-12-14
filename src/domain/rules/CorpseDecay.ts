import type { CorpseData } from '../colony/Corpses';
import { type BioMs, MS_PER_DAY } from '../core/units';
import { REGION_NEST } from '../world/Region';
import type { Rule, RuleContext } from './Rule';

/** How long the bodies lie (content/balance/mortality.ts). */
export interface CorpseBalance {
  readonly corpses: {
    /** A body outside the nest is gone after this many biological days. */
    readonly gardenBioDays: number;
    /** The nest holds at most this many; the oldest beyond it fall apart into waste. */
    readonly maxInNest: number;
  };
}

/**
 * What becomes of the bodies nobody carried away (M2-03, ADR-0035): one in the garden is gone
 * after a while (other animals, the weather); the nest keeps only so many, and the oldest
 * beyond that fall apart into the nest's waste, so nothing is lost and the list stays short.
 * Thresholds on time and count: the step size does not matter.
 */
export class CorpseDecay implements Rule {
  readonly id = 'corpses';
  readonly #balance: CorpseBalance;

  constructor(balance: CorpseBalance) {
    this.#balance = balance;
  }

  apply({ colony, bioMs }: RuleContext, _dtBio: BioMs): void {
    const { corpses, waste } = colony;
    const { gardenBioDays, maxInNest } = this.#balance.corpses;
    const items = corpses.items;
    let inside = 0;
    for (let k = items.length - 1; k >= 0; k--) {
      const corpse = items[k];
      if (!corpse) continue;
      if (!outside(corpse)) inside++;
      else if (bioMs - corpse.diedAt >= gardenBioDays * MS_PER_DAY) corpses.remove(corpse.id);
    }
    // The list is in the order of dying: the first one inside is the oldest.
    for (let k = 0; inside > maxInNest && k < corpses.items.length; ) {
      const corpse = corpses.items[k];
      if (!corpse || outside(corpse)) {
        k++;
        continue;
      }
      waste.add(corpse.massMg);
      corpses.remove(corpse.id);
      inside--;
    }
  }
}

/** Laid down somewhere outside the nest (a body not laid down yet counts as inside). */
function outside(corpse: CorpseData): boolean {
  return corpse.region >= 0 && corpse.region !== REGION_NEST;
}
