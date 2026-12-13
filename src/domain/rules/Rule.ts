import type { Colony } from '../colony/Colony';
import type { BioMs } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';

/** What a rule reads and writes: the colony's ledger, and its species. */
export interface RuleContext {
  readonly colony: Colony;
  readonly species: SpeciesProfile;
}

/**
 * A rule of the colony's biology (docs/ARCHITECTURE.md "Szabályok"). Rules write only the
 * ledger (stores, brood, population…), run in a fixed order, and are step-size independent:
 * one step of 300 s gives what 300 steps of 1 s give, so the same code serves live play and
 * the catch-up after an absence.
 */
export interface Rule {
  readonly id: string;
  apply(context: RuleContext, dtBio: BioMs): void;
}
