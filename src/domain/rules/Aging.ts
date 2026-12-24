import type { Ant, Caste } from '../colony/Ant';
import { mix32 } from '../core/hash';
import { type BioMs, MS_PER_DAY } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** What a body weighs (content/balance/mortality.ts). */
export interface AgingBalance {
  readonly corpses: { readonly massMg: Readonly<Record<Caste, number>> };
  /** Those held through an absence past their time live up to this many biological days more. */
  readonly heldDays: number;
}

/** Keeps the lifespan draws apart from every other use of the seed. */
const LIFESPAN_SALT = 0x6c696665;
const HOLD_SALT = 0x686f6c64;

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
 * the nest, so foragers die sooner than the workers that stay in, less the time the cold
 * spared it (M4-02: a wintering ant ages at the colony's `appetite`). An ant past it dies (the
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

  apply(context: RuleContext, dtBio: BioMs): void {
    const { colony, difficulty } = context;
    const ants = colony.population.agents;
    // In the cold they age slower (M4-02): the time spared, at the colony's pace this step.
    const spared = dtBio > 0 ? dtBio * (1 - colony.appetite) : 0;
    // Backwards: an ant that dies leaves the list.
    for (let k = ants.length - 1; k >= 0; k--) {
      const ant = ants[k];
      if (!ant || ant.leaving) continue;
      ant.life.chillMs += spared;
      if (!this.#worn(context, ant)) continue;
      if (ant.caste === 'worker' && difficulty.spares(staying(ants), colony.heldWorkers)) {
        this.#hold(context, ant);
        continue;
      }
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

  /**
   * A worker past its time that holds on through an absence (MJ-01) lives a little longer, each
   * by its own luck, so those held do not all go at once when the player is back.
   */
  #hold(context: RuleContext, ant: Ant): void {
    if (context.colony.heldWorkers === 0) return;
    const overMs = this.#wearOf(context, ant) - this.lifespanOf(context, ant) * MS_PER_DAY;
    const luck = lifespanLuck(this.#seed ^ HOLD_SALT, ant.id);
    ant.life.chillMs += overMs + luck * this.#balance.heldDays * MS_PER_DAY;
  }

  /** Whether `ant` has worn its lifespan out (the queen only where she can die of it). */
  #worn(context: RuleContext, ant: Ant): boolean {
    if (ant.caste === 'queen' && !context.difficulty.queenDies) return false;
    return this.#wearOf(context, ant) / MS_PER_DAY >= this.lifespanOf(context, ant);
  }

  /** Its worn age (ms). */
  #wearOf(context: RuleContext, ant: Ant): number {
    const { outsideMs, chillMs } = ant.life;
    const wear = context.species.outsideWear * context.colony.projects.skills.wear;
    return ant.ageAt(context.bioMs) + wear * outsideMs - chillMs;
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
