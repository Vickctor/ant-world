import { COLONY_ROOM } from '@content/balance/colony';
import { NestRoom } from '@domain/colony/NestRoom';
import { roomFactor } from '@domain/projects/upgradeEffects';
import { SoldierRearing } from '@domain/rules/SoldierRearing';
import type { SimState } from '@domain/sim/SimState';
import { broodDevelopment, queenLaying } from './assembleEconomy';
import type { RestoredWorld } from './restoreWorld';
import { CHAMBER_SCALE } from './zoneFollowers';

/** The nest's room, the queen's laying and the young's growth. */
export function nurseryRules(world: RestoredWorld, state: SimState) {
  const rest = { zones: world.nestZones, scale: CHAMBER_SCALE };
  const roomy = () => roomFactor(world.colony.projects);
  const room = new NestRoom(world.nest, COLONY_ROOM, roomy, rest);
  const soldiers = new SoldierRearing(world.needs, world.species);
  const development = broodDevelopment(world, state, soldiers);
  return { room, laying: queenLaying(world, room), soldiers, development };
}
