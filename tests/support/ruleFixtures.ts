import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { Colony } from '@domain/colony/Colony';
import { type BioMs, bioMs } from '@domain/core/units';
import type { Rule, RuleContext } from '@domain/rules/Rule';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { testColony } from './colonyFixtures';

export const SPECIES = new SpeciesProfile(LASIUS_NIGER);

/** The starting colony with the game's species, ready for a rule. */
export function ruleContext(colony: Colony = testColony()): RuleContext {
  return { colony, species: SPECIES, climate: null };
}

/** Applies `rule` for `total` biological time in `steps` equal steps. */
export function applyInSteps(rule: Rule, context: RuleContext, total: BioMs, steps: number): void {
  const dt = bioMs(total / steps);
  for (let i = 0; i < steps; i++) rule.apply(context, dt);
}
