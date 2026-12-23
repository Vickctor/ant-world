import { FOOD_BALANCE } from '@content/balance/food';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { WILD_BALANCE } from '@content/balance/wilds';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import { Shelter } from '@domain/labor/Shelter';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { GardenDays } from '@domain/spider/SpiderSystem';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { WILD_SITES } from '@domain/wilds/passages';
import { WildSystem } from '@domain/wilds/WildSystem';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import type { RestoredWorld } from './restoreWorld';

/** The forest's special areas (M7-07), by this game's mode. */
export function wildSystem(
  { difficulty, state, weather }: RestoredWorld,
  spawner: FoodSpawner,
  planner: DemandPlanner,
  days: GardenDays,
): WildSystem {
  return new WildSystem({
    ...{ seed: state.config.seed, sites: WILD_SITES, days, spawner, planner, difficulty },
    climate: state.season ?? ALWAYS_SUMMER,
    foodSlotMs: FOOD_BALANCE.slotMs,
    shelter: new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift), weather),
    balance: WILD_BALANCE,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}
