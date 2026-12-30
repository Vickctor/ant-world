import { BIRD_BALANCE } from '@content/balance/bird';
import { DAY_BALANCE } from '@content/balance/day';
import { BirdVisits } from '@domain/bird/BirdVisits';
import { epochMs } from '@domain/core/units';
import type { Calendar } from '@domain/time/Calendar';
import { solarDeclinationDeg, sunElevationDeg } from '@domain/time/DayCycle';
import type { RestoredWorld } from './restoreWorld';

/** The robin's visits to this game's clearing (MV-01), by the garden's daylight. */
export function birdVisits({ ground, state }: RestoredWorld, calendar: Calendar): BirdVisits {
  const { entrance } = ground.blueprint;
  const sunAt = (worldMs: number): number => {
    const at = epochMs(worldMs);
    const solar = calendar.minuteOfDay(at) - calendar.daylightSavingMin(at);
    const declination = solarDeclinationDeg(calendar.dayOfYear(at));
    return sunElevationDeg(DAY_BALANCE.latitudeDeg, declination, solar);
  };
  const seen = { entrance, obstacles: ground.obstacles };
  return new BirdVisits(state.config.seed, seen, sunAt, BIRD_BALANCE);
}
