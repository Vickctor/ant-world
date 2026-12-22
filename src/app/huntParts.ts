import { FOOD_BALANCE } from '@content/balance/food';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { PREY_BALANCE } from '@content/balance/prey';
import { SPIDER_BALANCE } from '@content/balance/spider';
import { WATER_BALANCE } from '@content/balance/weather';
import { HuntEnding } from '@domain/hunt/HuntEnding';
import { HuntSystem, type PreyDrop } from '@domain/hunt/HuntSystem';
import { RareDrop } from '@domain/hunt/RareDrop';
import { Struggle } from '@domain/hunt/Struggle';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import type { RestoredWorld } from './restoreWorld';

/** The squads' hunt for the garden's insects (MS-09), by this game's mode. */
export function huntSystem(world: RestoredWorld, drop: PreyDrop): HuntSystem {
  const { difficulty, ground } = world;
  const { seed } = world.state.config;
  return new HuntSystem({
    struggle: new Struggle(seed, HUNT_BALANCE, difficulty.huntToll),
    ending: new HuntEnding({
      balance: HUNT_BALANCE,
      difficulty,
      spawner: new FoodSpawner(seed, ground, FOOD_BALANCE, WATER_BALANCE),
      foodSlotMs: FOOD_BALANCE.slotMs,
      rare: new RareDrop(seed, HUNT_BALANCE.rareDrop),
      treasuryMg: () => world.rooms.store.treasuryCapacity(),
      corpseMg: MORTALITY_BALANCE.corpses.massMg.worker,
      entrance: ground.blueprint.entrance,
      leaveMs: PREY_BALANCE.leaveAheadMs,
      peaceDays: SPIDER_BALANCE.peaceDays,
    }),
    balance: HUNT_BALANCE,
    drop,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}
