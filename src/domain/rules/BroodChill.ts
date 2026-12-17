import type { ColdBalance } from '../climate/Cold';
import type { Brood } from '../colony/Brood';
import { STAGE_LARVA } from '../colony/Brood';
import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/**
 * The cold kills eggs and pupae (M4-02, ADR-0080; the owner's choice: only where the mode lets
 * it, realistic): in a chamber colder than `chillBelowC` a share of them dies every biological
 * day, the earliest cohorts first; the larvae overwinter. In the gentler modes every stage
 * waits for warmth (`BroodDevelopment`). Like `Waterlogging`: the expected deaths of a step,
 * the fraction carried over in the hardship, so the step size does not matter.
 */
export class BroodChill implements Rule {
  readonly id = 'chill';
  readonly #balance: ColdBalance['brood'];
  readonly #rate: number;
  #zoneC: Float64Array | undefined;

  constructor(balance: ColdBalance['brood']) {
    this.#balance = balance;
    this.#rate = balance.lossPerDay;
  }

  apply({ colony, climate, difficulty, events }: RuleContext, dtBio: BioMs): void {
    const { brood, hardship } = colony;
    this.#zoneC = climate?.zoneC;
    if (dtBio <= 0 || !this.#zoneC || !difficulty.coldKillsBrood) return;
    const share = 1 - Math.exp((-this.#rate * dtBio) / MS_PER_DAY);
    let cold = 0;
    for (let k = 0; k < brood.size; k++) if (this.#chilled(brood, k)) cold += brood.countAt(k);
    if (cold === 0) {
      hardship.chilled = 0;
      return;
    }
    const credit = hardship.chilled + cold * share;
    const dead = Math.min(Math.floor(credit), cold);
    hardship.chilled = dead === cold ? 0 : credit - dead;
    if (dead === 0) return;
    this.#kill(brood, dead);
    events.emit({ type: 'BroodChilled', count: dead });
  }

  /** Takes `count` chilled eggs and pupae, the earliest cohorts first. */
  #kill(brood: Brood, count: number): void {
    let left = count;
    for (let k = 0; k < brood.size && left > 0; ) {
      const n = this.#chilled(brood, k) ? Math.min(left, brood.countAt(k)) : 0;
      left -= n;
      const emptied = n > 0 && n === brood.countAt(k);
      if (n > 0) brood.take(k, n);
      if (!emptied) k++;
    }
  }

  /** Whether cohort `k` is eggs or pupae in a chamber too cold for them. */
  #chilled(brood: Brood, k: number): boolean {
    if (brood.stageAt(k) === STAGE_LARVA) return false;
    const c = this.#zoneC?.[brood.zoneAt(k)];
    return c !== undefined && c < this.#balance.chillBelowC;
  }
}
