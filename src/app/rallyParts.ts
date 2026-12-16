import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { NOTES_BALANCE } from '@content/balance/notes';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { Shelter } from '@domain/labor/Shelter';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import { RallyCrew } from '@domain/rally/RallyCrew';
import { RallySystem } from '@domain/rally/RallySystem';
import { rallyCommandHandlers } from '@domain/rally/rallyCommandHandlers';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';

/** The player's rally (MS-05): who answers it, its commands, and what ends it. */
export function rallyCommands(species: SpeciesProfile) {
  const garden = { halfMm: GARDEN_PATCH.sizeMm / 2 };
  return rallyCommandHandlers(DIRECTIVES_BALANCE.rally, garden, new RallyCrew(species));
}

export function rallySystem(): RallySystem {
  const shelter = new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift));
  return new RallySystem((state) => shelter.keepsIn(state));
}
