import { BirdAnswers } from '@application/birdInfo';
import { BIRD_BALANCE } from '@content/balance/bird';
import { DAY_BALANCE } from '@content/balance/day';
import { FOOD_BALANCE } from '@content/balance/food';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { BeakAim } from '@domain/bird/BeakAim';
import { BirdSystem } from '@domain/bird/BirdSystem';
import { BirdVisits } from '@domain/bird/BirdVisits';
import { epochMs } from '@domain/core/units';
import { Shelter } from '@domain/labor/Shelter';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { RoamVisits } from '@domain/roam/RoamVisits';
import type { SimState } from '@domain/sim/SimState';
import type { Calendar } from '@domain/time/Calendar';
import { solarDeclinationDeg, sunElevationDeg } from '@domain/time/DayCycle';
import { FoodLeaver } from '@domain/world/FoodLeaver';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';

/** The robin's visits to this game's clearing (MV-01), by the garden's daylight. */
export function birdVisits(
  { difficulty, ground, state }: RestoredWorld,
  calendar: Calendar,
): BirdVisits {
  const { entrance } = ground.blueprint;
  const sunAt = (worldMs: number): number => {
    const at = epochMs(worldMs);
    const solar = calendar.minuteOfDay(at) - calendar.daylightSavingMin(at);
    const declination = solarDeclinationDeg(calendar.dayOfYear(at));
    return sunElevationDeg(DAY_BALANCE.latitudeDeg, declination, solar);
  };
  const seen = { entrance, obstacles: ground.obstacles };
  const gentle = !difficulty.huntKills;
  return new BirdVisits(state.config.seed, seen, sunAt, BIRD_BALANCE, gentle);
}

/** What the port tells of them, and of those that pass through (MV-05). */
export function birdAnswers(
  visits: BirdVisits,
  system: BirdSystem,
  roams: RoamVisits,
  state: SimState,
): BirdAnswers {
  return new BirdAnswers(visits, system, roams, state);
}

/** What an animal lets fall, for the ants to find (MV-02, MV-05). */
export function foodLeaver(
  { weather }: RestoredWorld,
  spawner: FoodSpawner,
  { planner }: Pick<ColonyWork, 'planner'>,
): FoodLeaver {
  const shelter = outdoors(weather);
  return new FoodLeaver({ spawner, planner, shelter, foodSlotMs: FOOD_BALANCE.slotMs });
}

/** What the birds do to the clearing and its ants (MV-02), by this game's mode. */
export function birdSystem(
  { difficulty, state, weather }: RestoredWorld,
  visits: BirdVisits,
  leaver: FoodLeaver,
  { labor }: Pick<ColonyWork, 'labor'>,
): BirdSystem {
  return new BirdSystem({
    ...{ seed: state.config.seed, visits, leaver, difficulty, shelter: outdoors(weather) },
    aim: new BeakAim(labor, BIRD_BALANCE.peck.after),
    balance: BIRD_BALANCE,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}

function outdoors(weather: RestoredWorld['weather']): Shelter {
  return new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift), weather);
}
