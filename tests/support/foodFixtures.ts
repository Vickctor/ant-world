import { FOOD_BALANCE } from '@content/balance/food';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import type { FoodBalance } from '@domain/world/FoodSpawner';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { GardenGround } from '@domain/world/GardenGround';

/** The game's garden patch. */
export const GROUND = new GardenGround(GARDEN_PATCH);

/** Food in every slot, so a short test run has some. */
export const EVERY_SLOT: FoodBalance = { ...FOOD_BALANCE, chancePerSlot: 1 };

/** The garden's food system with its own spawner, as the GameContainer wires it. */
export function foodSystem(seed: number, balance: FoodBalance = FOOD_BALANCE): FoodSystem {
  return new FoodSystem(new FoodSpawner(seed, GROUND, balance), balance);
}
