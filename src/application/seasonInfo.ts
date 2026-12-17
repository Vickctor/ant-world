import { SEASON_BALANCE } from '@content/balance/seasons';
import type { Simulation } from '@domain/sim/Simulation';
import {
  airTemperatureC,
  monthDayOf,
  type Season,
  type SeasonPart,
  seasonOf,
  seasonPartOf,
} from '@domain/time/Season';
import type { CalendarMode } from '@domain/time/SeasonClock';

/** The game's year now (M4-01): the date, the season and the air. */
export interface SeasonInfo {
  /** The garden year, or the real calendar. */
  readonly mode: CalendarMode;
  readonly season: Season;
  readonly part: SeasonPart;
  /** Day of the year, 0 for 1 January; `yearDay` with the day's fraction (M4-01b). */
  readonly dayOfYear: number;
  readonly yearDay: number;
  /** The garden's date: month 1 … 12, day 1 … 31. */
  readonly month: number;
  readonly dayOfMonth: number;
  /** The air by the ground (°C). */
  readonly airC: number;
  /** Debug: how many days the date is shifted by. */
  readonly shiftDays: number;
}

const NOON_MIN = 720;

/** The year as the port answers it; null before the world has one, or a time. */
export function seasonInfo(
  sim: Pick<Simulation, 'season' | 'day' | 'weather' | 'clock'>,
): SeasonInfo | null {
  const season = sim.season;
  // Before the first step the garden's clock has not met the wall clock yet.
  if (!season || sim.clock.worldMs === 0) return null;
  const yearDay = season.yearDay(sim.clock.worldMs);
  const date = monthDayOf(yearDay);
  return {
    mode: season.mode,
    season: seasonOf(yearDay, SEASON_BALANCE),
    part: seasonPartOf(yearDay, SEASON_BALANCE),
    dayOfYear: Math.floor(yearDay),
    yearDay,
    month: date.month,
    dayOfMonth: date.day,
    airC: airTemperatureC(
      yearDay,
      sim.day?.solarMin ?? NOON_MIN,
      sim.weather?.kind ?? null,
      SEASON_BALANCE,
    ),
    shiftDays: season.shiftDays,
  };
}
