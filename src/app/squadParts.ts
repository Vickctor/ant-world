import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { FOREST } from '@content/blueprints/forest';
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
import type { GardenGround } from '@domain/world/GardenGround';
import { ashore } from '@domain/world/Pools';

/** Where the player may send ants or have something built. */
export function orderGround(ground: GardenGround) {
  const { entrance, sizeMm } = FOREST;
  const { clearanceMm } = FOOD_BALANCE.placement;
  return {
    ...{ halfMm: sizeMm / 2, entrance },
    dry: (x: number, z: number) => ashore(ground.water, x, z, clearanceMm),
  };
}

/** How far out the ground goes either way (mm): the 20 m forest's edge, or the garden's own. */
function farthestMm(ground: GardenGround): number {
  return ground.outer?.halfMm ?? ground.halfMm;
}

/**
 * The commands of what ants are sent to do by name: the player's squads (MS-05b), the
 * pheromone trails (MS-06) and the guard posts (MS-10).
 */
export function freeAntCommands(species: SpeciesProfile, ground: GardenGround) {
  const garden = orderGround(ground);
  // Squads and posts go out into the 20 m forest, unknown ground too (M8-28); trails do not.
  const forest = { ...garden, halfMm: farthestMm(ground) };
  const recruits = new SquadRecruits(species);
  return {
    ...squadCommandHandlers(DIRECTIVES_BALANCE.squads, forest, recruits),
    ...trailCommandHandlers(DIRECTIVES_BALANCE.trails, garden, recruits),
    ...guardCommandHandlers(forest),
  };
}

/** Ends the squads that are over, mans the guard posts and looks after the trails, before the work. */
export function freeAntSystems(species: SpeciesProfile, shelter: Shelter): readonly SimSystem[] {
  const recruits = new SquadRecruits(species);
  return [
    new SquadSystem(),
    new GuardSystem({
      ...{ recruits, shelter, entrance: FOREST.entrance },
      awayStepMs: PREY_BALANCE.awayStepMs,
    }),
    new TrailSystem(DIRECTIVES_BALANCE.trails, WEATHER_BALANCE.shelter, recruits),
  ];
}
