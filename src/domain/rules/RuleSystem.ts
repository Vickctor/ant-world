import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { Rule, RuleContext } from './Rule';

/**
 * Runs the colony's rules once per economy period (1 s), in their fixed order, with the
 * biological time since the last run. Without a colony it waits.
 */
export class RuleSystem implements SimSystem {
  readonly id = 'economy';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #rules: readonly Rule[];
  readonly #species: SpeciesProfile;
  /** Made once per colony, so a run allocates nothing. */
  #context: RuleContext | null = null;

  constructor(rules: readonly Rule[], species: SpeciesProfile) {
    this.#rules = rules;
    this.#species = species;
  }

  update(context: SystemContext): void {
    const colony = context.state.colony;
    if (!colony) return;
    if (this.#context?.colony !== colony) this.#context = { colony, species: this.#species };
    for (const rule of this.#rules) rule.apply(this.#context, context.dtBio);
  }
}
