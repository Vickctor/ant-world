import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/**
 * The treasury's resin is spent as it keeps the nest clean (M5-05a): half of it in
 * `halfLifeBioDays`. It decays exponentially, so one long step gives what many short ones give.
 */
export class ResinWear implements Rule {
  readonly id = 'resinWear';
  readonly #rate: number;

  constructor(halfLifeBioDays: number) {
    if (!(halfLifeBioDays > 0)) throw new RangeError('Resin wear needs a half-life');
    this.#rate = Math.LN2 / halfLifeBioDays;
  }

  apply({ colony }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0 || !(colony.treasury.amount('resin') > 0)) return;
    colony.treasury.keep('resin', Math.exp((-this.#rate * dtBio) / MS_PER_DAY));
  }
}
