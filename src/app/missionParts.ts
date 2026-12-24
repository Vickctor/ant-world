import { FOOD_BALANCE } from '@content/balance/food';
import { CHAIN_BOOK, CHAIN_OPEN } from '@content/missions/chainBook';
import { MISSION_BALANCE, MISSION_BOOK } from '@content/missions/missionBook';
import type { EventTap } from '@domain/core/DomainEvent';
import { ChainSystem } from '@domain/missions/ChainSystem';
import { MissionCounter } from '@domain/missions/MissionCounter';
import { MissionDealer } from '@domain/missions/MissionDealer';
import { MissionSystem } from '@domain/missions/MissionSystem';
import { missionCommandHandlers } from '@domain/missions/missionCommandHandlers';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import type { RestoredWorld } from './restoreWorld';

export interface MissionParts {
  readonly system: MissionSystem;
  readonly chain: ChainSystem;
  readonly commands: ReturnType<typeof missionCommandHandlers>;
  /** Counts the events for the missions, then passes them on to `next`. */
  readonly counting: (next: EventTap) => EventTap;
}

/** The short missions (MS-22a): their dealing, counting and rewards. */
export function missionParts(world: RestoredWorld, spawner: FoodSpawner): MissionParts {
  const dealer = new MissionDealer(MISSION_BOOK);
  return {
    system: new MissionSystem({
      dealer,
      balance: MISSION_BALANCE,
      spawner,
      foodSlotMs: FOOD_BALANCE.slotMs,
      plants: world.ground.blueprint.plants,
    }),
    chain: new ChainSystem({ book: CHAIN_BOOK, open: CHAIN_OPEN }),
    commands: missionCommandHandlers(dealer, MISSION_BALANCE),
    counting: (next) => new MissionCounter(dealer, next),
  };
}
