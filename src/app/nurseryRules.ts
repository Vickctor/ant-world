import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_ROOM } from '@content/balance/colony';
import { NestRoom } from '@domain/colony/NestRoom';
import { roomFactor } from '@domain/projects/upgradeEffects';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { SoldierRearing } from '@domain/rules/SoldierRearing';
import type { SimState } from '@domain/sim/SimState';
import { broodDevelopment } from './assembleEconomy';
import { growthLevels } from './growthLevels';
import type { RestoredWorld } from './restoreWorld';

function queenLaying(world: RestoredWorld, room: NestRoom): QueenLaying {
  const { needs, rooms } = world;
  return new QueenLaying(BROOD_BALANCE, room, needs, rooms.brood, growthLevels(world));
}

/** The nest's room, the queen's laying and the young's growth. */
export function nurseryRules(world: RestoredWorld, state: SimState) {
  const room = new NestRoom(world.nest, COLONY_ROOM, () => roomFactor(world.colony.projects));
  const soldiers = new SoldierRearing(world.needs, world.species);
  const development = broodDevelopment(world, state, soldiers);
  return { room, laying: queenLaying(world, room), soldiers, development };
}
