import type { Brood } from '../colony/Brood';
import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** When a chamber is waterlogged, and how fast its young drown (content/balance/entrance.ts). */
export interface SoakedBalance {
  readonly from: number;
  readonly halfLifeBioDays: number;
}

/**
 * The young in a waterlogged chamber drown (MS-07, ADR-0073): rain that ran in at the open
 * entrance soaked it. Half of them in `halfLifeBioDays`, scaled by the mode's death rate; in
 * kid mode none (they only stop growing, `BroodDevelopment`). The nurses carry eggs and
 * larvae to a drier chamber when there is one (`BroodSiting`). The fraction of a young one
 * is carried over in the colony's hardship, so a long step drowns as many as short ones do.
 */
export class Waterlogging implements Rule {
  readonly id = 'waterlogging';
  readonly #balance: SoakedBalance;
  readonly #rate: number;

  constructor(balance: SoakedBalance) {
    if (!(balance.halfLifeBioDays > 0)) throw new RangeError('Waterlogging needs a half-life');
    this.#balance = balance;
    this.#rate = Math.LN2 / balance.halfLifeBioDays;
  }

  apply({ colony, climate, difficulty, events }: RuleContext, dtBio: BioMs): void {
    const { brood, hardship } = colony;
    const moisture = climate?.zoneMoisture;
    const scale = difficulty.deathRateScale;
    if (dtBio <= 0 || !moisture || !(scale > 0)) return;
    const rate = this.#rate * scale * colony.projects.skills.drowning;
    const share = 1 - Math.exp((-rate * dtBio) / MS_PER_DAY);
    let soaked = 0;
    for (let k = 0; k < brood.size; k++) {
      if (this.#soaked(moisture, brood.zoneAt(k))) soaked += brood.countAt(k);
    }
    if (soaked === 0) {
      hardship.drowned = 0;
      return;
    }
    const credit = hardship.drowned + soaked * share;
    const drowned = Math.min(Math.floor(credit), soaked);
    hardship.drowned = drowned === soaked ? 0 : credit - drowned;
    if (drowned === 0) return;
    this.#drown(brood, moisture, drowned);
    events.emit({ type: 'BroodDrowned', count: drowned });
  }

  /** Takes `count` young out of the waterlogged chambers, the earliest cohorts first. */
  #drown(brood: Brood, moisture: Float64Array, count: number): void {
    let left = count;
    for (let k = 0; k < brood.size && left > 0; ) {
      const n = this.#soaked(moisture, brood.zoneAt(k)) ? Math.min(left, brood.countAt(k)) : 0;
      left -= n;
      const emptied = n > 0 && n === brood.countAt(k);
      if (n > 0) brood.take(k, n);
      if (!emptied) k++;
    }
  }

  #soaked(moisture: Float64Array, zone: number): boolean {
    return (moisture[zone] ?? 0) >= this.#balance.from;
  }
}
