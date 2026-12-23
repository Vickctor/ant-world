import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import { SOLDIER_SLOWNESS } from '../colony/soldierLarva';
import { mostSoldiers } from '../projects/upgradeEffects';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { meterFactor } from './meterFactor';

/** How many of the larvae grow into soldiers now, and what holds the colony back (0 … 1). */
export interface SoldierFactors {
  /** The share the player's direction and the upgrade allow. */
  asked: number;
  protein: number;
  care: number;
}

/**
 * How many of the larvae grow into soldiers (M8-01b, ADR-0110): at most the share the upgrade's
 * level and the player's direction allow, as far as the protein and the nurses' care reach. It
 * is settled halfway through a larva's growth; the rest become workers.
 */
export class SoldierRearing {
  readonly #needs: NeedsEvaluator;
  readonly #species: SpeciesProfile;
  readonly #last: SoldierFactors = { asked: 0, protein: 0, care: 0 };

  constructor(needs: NeedsEvaluator, species: SpeciesProfile) {
    this.#needs = needs;
    this.#species = species;
  }

  /** Whether the colony raises any now. */
  wanted(colony: Colony): boolean {
    return colony.rearing.soldiers !== 'workers' && mostSoldiers(colony.projects) > 0;
  }

  factors(colony: Colony, out: SoldierFactors = { asked: 0, protein: 0, care: 0 }): SoldierFactors {
    const { direction, protein, care } = SOLDIER_BALANCE;
    out.asked = mostSoldiers(colony.projects) * direction[colony.rearing.soldiers];
    out.protein = meterFactor(this.#needs.levelOf(colony, 'protein'), protein);
    out.care = meterFactor(colony.brood.care * 100, care);
    return out;
  }

  /**
   * How long until the first of the young soldiers hatches, well fed at the reference
   * temperature (biological days); null while none is raised.
   */
  firstDueBioDays({ brood }: Colony): number | null {
    let first: number | null = null;
    for (let k = 0; k < brood.size; k++) {
      if (!brood.soldierAt(k)) continue;
      const stage = brood.stageAt(k);
      const slow = stage === STAGE_LARVA ? SOLDIER_SLOWNESS : 1;
      let days = (1 - brood.progressAt(k)) * this.#species.stageDays(stage) * slow;
      if (stage === STAGE_LARVA) days += this.#species.stageDays(STAGE_PUPA);
      first = first === null ? days : Math.min(first, days);
    }
    return first;
  }

  /** How many of `larvae`, now halfway grown, become soldiers. */
  settle(colony: Colony, larvae: number): number {
    const { asked, protein, care } = this.factors(colony, this.#last);
    return colony.rearing.settle(larvae, asked * protein * care);
  }
}
