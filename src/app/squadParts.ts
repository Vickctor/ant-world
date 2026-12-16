import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { SquadRecruits } from '@domain/squad/SquadRecruits';
import { squadCommandHandlers } from '@domain/squad/squadCommandHandlers';

/** The commands of the player's squads (MS-05b): who can be in one, and how they are sent. */
export function squadCommands(species: SpeciesProfile) {
  const garden = { halfMm: GARDEN_PATCH.sizeMm / 2 };
  return squadCommandHandlers(DIRECTIVES_BALANCE.squads, garden, new SquadRecruits(species));
}
