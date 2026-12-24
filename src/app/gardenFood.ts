import { FOOD_BALANCE } from '@content/balance/food';
import { WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import type { SimState } from '@domain/sim/SimState';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { GroundFood } from '@domain/world/GroundFood';
import { MaterialSpawner } from '@domain/world/MaterialSpawner';
import type { ColonyWork } from './colonyLabor';
import type { RestoredWorld } from './restoreWorld';

/** What the foraging grounds bring and keep back of the garden's food (MJ-01). */
function groundFood(parts: {
  readonly world: RestoredWorld;
  readonly work: Pick<ColonyWork, 'far'>;
  readonly spawner: FoodSpawner;
}): GroundFood {
  const { state, ground } = parts.world;
  return new GroundFood({
    seed: state.config.seed,
    spawner: parts.spawner,
    balance: FOOD_BALANCE,
    seasons: state.season ?? ALWAYS_SUMMER,
    areas: ground.areas,
    far: parts.work.far,
    insectsAfterRain: WATER_BALANCE.afterRain.insectWeight,
  });
}

/** The forest's rare materials (M5-05a): under its pines and by its flower clumps. */
function materialSpawner({
  state,
  world,
  spawner,
}: {
  readonly state: SimState;
  readonly world: RestoredWorld;
  readonly spawner: FoodSpawner;
}): MaterialSpawner {
  return new MaterialSpawner({
    seed: state.config.seed,
    forest: world.ground.forest,
    balance: FOOD_BALANCE.materials,
    slotMs: FOOD_BALANCE.slotMs,
    seasons: world.state.season ?? undefined,
    place: (kind, id, spot, at) =>
      spawner.isFree(spot.x, spot.z) ? spawner.leave(kind, id, spot, at, 1) : null,
  });
}

/** The garden's food system (M1-05): the slots' food, rain's marks on it, the rare materials. */
export function gardenFood(parts: {
  readonly state: SimState;
  readonly world: RestoredWorld;
  readonly work: Pick<ColonyWork, 'far'>;
  readonly spawner: FoodSpawner;
}): FoodSystem {
  const rain = {
    ...WATER_BALANCE,
    weatherSlotMs: WEATHER_BALANCE.slotMs,
    afterRainHours: WATER_BALANCE.afterRain.hours,
  };
  const materials = materialSpawner(parts);
  return new FoodSystem(parts.spawner, FOOD_BALANCE, rain, materials, groundFood(parts));
}
