import { DIFFICULTIES } from '@content/balance/difficulty';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { Colony } from '@domain/colony/Colony';
import type { DomainEvent, EventSink } from '@domain/core/DomainEvent';
import { type BioMs, bioMs } from '@domain/core/units';
import { type DifficultyId, DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { ClimateNow, Rule, RuleContext } from '@domain/rules/Rule';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { testColony } from './colonyFixtures';

export const SPECIES = new SpeciesProfile(LASIUS_NIGER);

/** The game's three modes. */
export const POLICIES: Readonly<Record<DifficultyId, DifficultyPolicy>> = {
  kid: new DifficultyPolicy(DIFFICULTIES.kid),
  normal: new DifficultyPolicy(DIFFICULTIES.normal),
  realistic: new DifficultyPolicy(DIFFICULTIES.realistic),
};

/** A rule context a test moves on itself: the clock and the climate can change. */
export type TestRuleContext = { -readonly [K in keyof RuleContext]: RuleContext[K] } & {
  /** Every event the rules told. */
  readonly told: DomainEvent[];
};

/** The starting colony with the game's species in normal mode, ready for a rule. */
export function ruleContext(
  colony: Colony = testColony(),
  climate: ClimateNow | null = null,
  difficulty: DifficultyId = 'normal',
): TestRuleContext {
  const told: DomainEvent[] = [];
  const events: EventSink = { emit: (event) => told.push(event) };
  return {
    colony,
    species: SPECIES,
    difficulty: POLICIES[difficulty],
    climate,
    bioMs: bioMs(0),
    events,
    told,
  };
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
