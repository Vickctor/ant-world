import type { Ant, Caste } from '../colony/Ant';
import { mix32 } from '../core/hash';
import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** What a body weighs (content/balance/mortality.ts). */
export interface AgingBalance {
  readonly corpses: { readonly massMg: Readonly<Record<Caste, number>> };
}

/** Keeps the lifespan draws apart from every other use of the seed. */
const LIFESPAN_SALT = 0x6c696665;

/**
 * An ant's own draw for its lifespan, 0 … 1: fixed by the game's seed and its id, so it needs
 * no saved state and no random stream, and is the same live and away. Part of the save
 * format: changing it would change how long the ants of a saved game live.
 */
export function lifespanLuck(seed: number, antId: number): number {
  return (mix32(mix32(seed ^ LIFESPAN_SALT) ^ Math.imul(antId, 0x9e3779b1)) + 0.5) / 2 ** 32;
}

/**
 * Old age (M2-03, ADR-0035). Every ant has its own lifespan on the species' curve; it is
 * measured against the ant's worn age: its age, and extra days for the time it spent outside
 * the nest, so foragers die sooner than the workers that stay in. An ant past it dies (the
 * work lays its body where it stood), or, where nobody dies (kid mode), sets out to leave the
 * garden. The queen dies of age only where the difficulty lets her, and the workers the
 * difficulty spares hold on.
 *
 * A threshold on time: the step size only decides how soon after it the rule notices.
 */
export class Aging implements Rule {
  readonly id = 'aging';
  readonly #seed: number;
  readonly #balance: AgingBalance;

  constructor(seed: number, balance: AgingBalance) {
    this.#seed = seed;
    this.#balance = balance;
  }

  /** The worn age (days) at which `ant` dies of old age. */
  lifespanOf(context: Pick<RuleContext, 'species'>, ant: Ant): number {
    return context.species.lifespanDays(ant.caste, lifespanLuck(this.#seed, ant.id));
  }

  apply(context: RuleContext, _dtBio: BioMs): void {
    const { colony, species, difficulty } = context;
    const ants = colony.population.agents;
    // Backwards: an ant that dies leaves the list.
    for (let k = ants.length - 1; k >= 0; k--) {
      const ant = ants[k];
      if (!ant || ant.leaving) continue;
      if (ant.caste === 'queen' && !difficulty.queenDies) continue;
      const worn =
        (ant.ageAt(context.bioMs) + species.outsideWear * ant.life.outsideMs) / MS_PER_DAY;
      if (worn < this.lifespanOf(context, ant)) continue;
      if (ant.caste === 'worker' && difficulty.spares(staying(ants))) continue;
      if (difficulty.oldAge === 'farewell') ant.takeLeave();
      else
        colony.lose(
          ant,
          'age',
          context.bioMs,
          this.#balance.corpses.massMg[ant.caste],
          context.events,
        );
    }
  }
}

/** The workers that are not on their way out. */
function staying(ants: readonly Ant[]): number {
  let n = 0;
  for (const ant of ants) {
    if (ant.caste === 'worker' && !ant.leaving) n++;
  }
  return n;
}
