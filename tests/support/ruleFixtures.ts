import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { Colony } from '@domain/colony/Colony';
import type { DomainEvent, EventSink } from '@domain/core/DomainEvent';
import { type BioMs, bioMs } from '@domain/core/units';
import type { ClimateNow, Rule, RuleContext } from '@domain/rules/Rule';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { testColony } from './colonyFixtures';

export const SPECIES = new SpeciesProfile(LASIUS_NIGER);

/** A rule context a test moves on itself: the clock and the climate can change. */
export type TestRuleContext = { -readonly [K in keyof RuleContext]: RuleContext[K] } & {
  /** Every event the rules told. */
  readonly told: DomainEvent[];
};

/** The starting colony with the game's species, ready for a rule. */
export function ruleContext(
  colony: Colony = testColony(),
  climate: ClimateNow | null = null,
): TestRuleContext {
  const told: DomainEvent[] = [];
  const events: EventSink = { emit: (event) => told.push(event) };
  return { colony, species: SPECIES, climate, bioMs: bioMs(0), events, told };
}

/**
 * Applies `rules` in order for `total` biological time in `steps` equal steps, the context's
 * clock moving on with them.
 */
export function applyInSteps(
  rules: Rule | readonly Rule[],
  context: TestRuleContext,
  total: BioMs,
  steps: number,
): void {
  const list = Array.isArray(rules) ? rules : [rules as Rule];
  const dt = bioMs(total / steps);
  for (let i = 0; i < steps; i++) {
    context.bioMs = bioMs(context.bioMs + dt);
    for (const rule of list) rule.apply(context, dt);
  }
}
