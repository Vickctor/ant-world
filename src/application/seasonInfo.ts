import { COLD_BALANCE } from '@content/balance/cold';
import { SEASON_BALANCE } from '@content/balance/seasons';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { NO_SITE, STAGE_EGG } from '@domain/colony/Brood';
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
  /** The queen's chamber (°C, M4-02): the soil's at its depth; null without a garden. */
  readonly nestC: number | null;
  /** The air is too cold for anyone to go out (M4-02, below 5 °C). */
  readonly tooCold: boolean;
  /** Debug: how many days the date is shifted by. */
  readonly shiftDays: number;
}

const NOON_MIN = 720;

/** The year as the port answers it; null before the world has one, or a time. */
export function seasonInfo(
  sim: Pick<Simulation, 'season' | 'day' | 'weather' | 'clock' | 'colony' | 'zones'>,
): SeasonInfo | null {
  const season = sim.season;
  // Before the first step the garden's clock has not met the wall clock yet.
  if (!season || sim.clock.worldMs === 0) return null;
  const yearDay = season.yearDay(sim.clock.worldMs);
  const date = monthDayOf(yearDay);
  const airC = airTemperatureC(
    yearDay,
    sim.day?.solarMin ?? NOON_MIN,
    sim.weather?.kind ?? null,
    SEASON_BALANCE,
  );
  return {
    mode: season.mode,
    season: seasonOf(yearDay, SEASON_BALANCE),
    part: seasonPartOf(yearDay, SEASON_BALANCE),
    dayOfYear: Math.floor(yearDay),
    yearDay,
    month: date.month,
    dayOfMonth: date.day,
    airC,
    nestC: nestTemperature(sim),
    tooCold: sim.weather !== null && airC < COLD_BALANCE.outdoorStopBelowC,
    shiftDays: season.shiftDays,
  };
}

/**
 * The soil's temperature where the eggs lie now (M4-02), not where the queen walks (M8-21), so
 * it does not jump; before a pile was chosen, in her chamber. Null without one.
 */
function nestTemperature(
  sim: Pick<Simulation, 'season' | 'weather' | 'clock' | 'colony' | 'zones'>,
): number | null {
  const { season, weather, colony, zones } = sim;
  const pile = colony?.brood.siteOf(STAGE_EGG) ?? NO_SITE;
  const zone = zones?.list[pile === NO_SITE ? (colony?.queen?.chamber ?? 0) : pile];
  if (!season || !weather || !zone) return null;
  const depthMm = (NEST_SLICE.depthVoxels - 1 - zone.y) * NEST_SLICE.voxelMm;
  return season.soilAt(depthMm, sim.clock.worldMs, weather.kind);
}
