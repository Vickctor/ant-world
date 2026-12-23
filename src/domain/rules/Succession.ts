import type { NameGenerator } from '../colony/NameGenerator';
import { Queen } from '../colony/Queen';
import type { SuccessionBalance } from '../colony/succession';
import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/**
 * The colony raises its new queen (M10-08, ADR-0138): a simplification, as most real colonies
 * of one queen cannot. She comes out after `raiseBioDays`, once there is room for her.
 */
export class SuccessionRule implements Rule {
  readonly id = 'succession';
  readonly #names: NameGenerator;
  readonly #capacity: number;
  readonly #balance: SuccessionBalance;

  constructor(names: NameGenerator, capacity: number, balance: SuccessionBalance) {
    if (!(balance.raiseBioDays > 0)) throw new RangeError('Raising a queen takes time');
    this.#names = names;
    this.#capacity = capacity;
    this.#balance = balance;
  }

  apply({ colony, bioMs, events }: RuleContext, dtBio: BioMs): void {
    const { succession, population } = colony;
    if (!succession || dtBio <= 0) return;
    const step = dtBio / MS_PER_DAY / this.#balance.raiseBioDays;
    succession.progress = Math.min(1, succession.progress + step);
    if (succession.progress < 1 || population.size >= this.#capacity) return;
    const id = population.takeId();
    const name = this.#names.queen(population);
    population.add(new Queen(id, bioMs, name, succession.chamber));
    colony.succession = null;
    events.emit({ type: 'QueenRaised', antId: id });
  }
}
