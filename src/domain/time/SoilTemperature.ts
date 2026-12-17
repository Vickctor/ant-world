import type { WeatherKind } from '../climate/Weather';
import { DAYS_PER_YEAR, type SeasonBalance } from './Season';

const MINUTES_PER_DAY = 1_440;
const TURN = 2 * Math.PI;

/**
 * The soil's temperature (°C) at `depthMm` below the surface, on a day of the year at a solar
 * time of day (minutes), in a weather (M4-02, ADR-0080; docs/adr/0013): the air's year and
 * day waves (`airTemperatureC`), each damped by e^(−depth / its damping depth) and late by
 * depth / damping depth radians, the closed solution of heat flowing into an even soil. A
 * closed formula of the time, so the same hour has the same soil live and while the player is
 * away, and nothing is stepped or saved.
 */
export function soilTemperatureC(
  yearDay: number,
  solarMin: number,
  weather: WeatherKind,
  depthMm: number,
  balance: SeasonBalance,
): number {
  const { air, soil } = balance;
  const depth = Math.max(0, depthMm);
  const yearLag = depth / soil.yearDampingMm;
  const year = Math.cos(TURN * ((yearDay - air.warmestDay) / DAYS_PER_YEAR) - yearLag);
  const dayLag = depth / soil.dayDampingMm;
  const day = Math.cos(TURN * ((solarMin - air.warmestSolarMin) / MINUTES_PER_DAY) - dayLag);
  const shade = air.weather[weather];
  const range = (air.dayRangeC.mean + air.dayRangeC.yearSwing * year) * shade.range;
  return (
    seasonSoilC(yearDay, depth, balance) +
    shade.shiftC * Math.exp(-depth / soil.weatherDampingMm) +
    (range / 2) * Math.exp(-dayLag) * day
  );
}

/**
 * The soil's temperature (°C) at `depthMm` on a day of the year, without the day's wave and the
 * weather (M4-02b, ADR-0081): what a chamber is like that season. It goes once up and once down
 * in a year, so the colony's winter begins and ends once, not with every cold night.
 */
export function seasonSoilC(yearDay: number, depthMm: number, balance: SeasonBalance): number {
  const { air, soil } = balance;
  const yearLag = Math.max(0, depthMm) / soil.yearDampingMm;
  const year = Math.cos(TURN * ((yearDay - air.warmestDay) / DAYS_PER_YEAR) - yearLag);
  return (
    air.meanC + soil.warmerC + air.yearSwingC * soil.yearSwingShare * Math.exp(-yearLag) * year
  );
}
