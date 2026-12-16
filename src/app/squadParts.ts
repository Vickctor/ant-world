import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GuardSystem } from '@domain/guard/GuardSystem';
import { guardCommandHandlers } from '@domain/guard/guardCommandHandlers';
import type { Shelter } from '@domain/labor/Shelter';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { SquadRecruits } from '@domain/squad/SquadRecruits';
import { SquadSystem } from '@domain/squad/SquadSystem';
import { squadCommandHandlers } from '@domain/squad/squadCommandHandlers';
import { TrailSystem } from '@domain/trail/TrailSystem';
import { trailCommandHandlers } from '@domain/trail/trailCommandHandlers';

/**
 * The commands of what ants are sent to do by name: the player's squads (MS-05b), the
 * pheromone trails (MS-06) and the guard posts (MS-10).
 */
export function freeAntCommands(species: SpeciesProfile) {
  const { entrance, sizeMm } = GARDEN_PATCH;
  const garden = { halfMm: sizeMm / 2, entrance };
  const recruits = new SquadRecruits(species);
  return {
    ...squadCommandHandlers(DIRECTIVES_BALANCE.squads, garden, recruits),
    ...trailCommandHandlers(DIRECTIVES_BALANCE.trails, garden, recruits),
    ...guardCommandHandlers(garden),
  };
}

/** Ends the squads that are over, mans the guard posts and looks after the trails, before the work. */
export function freeAntSystems(species: SpeciesProfile, shelter: Shelter): readonly SimSystem[] {
  const recruits = new SquadRecruits(species);
  return [
    new SquadSystem(),
    new GuardSystem({
      ...{ recruits, shelter, entrance: GARDEN_PATCH.entrance },
      awayStepMs: PREY_BALANCE.awayStepMs,
    }),
    new TrailSystem(DIRECTIVES_BALANCE.trails, WEATHER_BALANCE.shelter, recruits),
  ];
}
