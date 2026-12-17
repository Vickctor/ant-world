import { FOOD_BALANCE } from '@content/balance/food';
import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { ClimateSystem } from '@domain/climate/ClimateSystem';
import { MoistureRules, moistureLayout } from '@domain/climate/MoistureRules';
import { Weather } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import { type AirOf, ALWAYS_SUMMER } from '@domain/time/Season';
import { nestZones } from '@domain/world/Zone';
import { GROUND } from './foodFixtures';

/** The moisture's rules on the game's garden and nest, as the GameContainer wires them. */
export function gameMoistureRules(): MoistureRules {
  return new MoistureRules(
    MOISTURE_BALANCE,
    moistureLayout(
      {
        halfMm: GROUND.halfMm,
        lawn: (x, z) => GROUND.lawn(x, z),
        obstacles: GROUND.obstacles,
        leaves: GARDEN_PATCH.leaves,
        leafRadiusMm: FOOD_BALANCE.placement.leafRadiusMm,
        entrance: GARDEN_PATCH.entrance,
      },
      NEST_SLICE,
      nestZones(NEST_SLICE),
      MOISTURE_BALANCE,
    ),
  );
}

/** The game's weather chain for `seed`. */
export function gameChain(seed: number): WeatherChain {
  return new WeatherChain(seed, WEATHER_BALANCE);
}

/** The climate system on the game's numbers. */
export function climateSystem(
  seed: number,
  rules = gameMoistureRules(),
  air: AirOf = ALWAYS_SUMMER,
): ClimateSystem {
  return new ClimateSystem(gameChain(seed), WEATHER_BALANCE, rules, MOISTURE_BALANCE, air);
}

/** A new weather with the game's history length. */
export function newWeather(): Weather {
  return new Weather(null, WEATHER_BALANCE.historySlots);
}
