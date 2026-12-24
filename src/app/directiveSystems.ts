import { ColonyRuleSystem } from '@domain/colonyRules/ColonyRuleSystem';
import { COLONY_RULE_HANDLERS } from '@domain/colonyRules/colonyRuleCommandHandlers';
import { SEAL_HANDLERS } from '@domain/entrance/sealCommandHandlers';
import type { NoteOccasions } from '@domain/notes/NoteOccasions';
import { ShiftSystem } from '@domain/notes/ShiftSystem';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { RestoredWorld } from './restoreWorld';

export const DIRECTIVE_HANDLERS = { ...SEAL_HANDLERS, ...COLONY_RULE_HANDLERS };

/**
 * What moves the colony's directives for a while, before the work reads them: the end of a
 * note's shift (M2-06b) and the player's rules (M10-11).
 */
export function directiveSystems(world: RestoredWorld, occasions: NoteOccasions): SimSystem[] {
  const parts = { species: world.species, needs: world.needs, occasions };
  return [new ShiftSystem(occasions), new ColonyRuleSystem(parts)];
}
