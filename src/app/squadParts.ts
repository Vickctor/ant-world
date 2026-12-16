import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { SquadRecruits } from '@domain/squad/SquadRecruits';
import { SquadSystem } from '@domain/squad/SquadSystem';
import { squadCommandHandlers } from '@domain/squad/squadCommandHandlers';
import { TrailSystem } from '@domain/trail/TrailSystem';
import { trailCommandHandlers } from '@domain/trail/trailCommandHandlers';

/**
 * The commands of what the free ants are sent to do: the player's squads (MS-05b) and the
 * pheromone trails (MS-06).
 */
export function freeAntCommands(species: SpeciesProfile) {
  const { entrance, sizeMm } = GARDEN_PATCH;
  const garden = { halfMm: sizeMm / 2, entrance };
  const recruits = new SquadRecruits(species);
  return {
    ...squadCommandHandlers(DIRECTIVES_BALANCE.squads, garden, recruits),
    ...trailCommandHandlers(DIRECTIVES_BALANCE.trails, garden, recruits),
  };
}

/** Ends the squads that are over and looks after the trails, before the work reads them. */
export function freeAntSystems(species: SpeciesProfile): readonly SimSystem[] {
  const recruits = new SquadRecruits(species);
  return [
    new SquadSystem(),
    new TrailSystem(DIRECTIVES_BALANCE.trails, WEATHER_BALANCE.shelter, recruits),
  ];
}
