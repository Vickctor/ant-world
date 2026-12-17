import { SEASON_BALANCE } from '@content/balance/seasons';
import type { WeatherKind } from '../climate/Weather';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** A season's first, middle and last third. */
export const SEASON_PARTS = ['early', 'mid', 'late'] as const;
export type SeasonPart = (typeof SEASON_PARTS)[number];

export const DAYS_PER_YEAR = 365;
const MINUTES_PER_DAY = 1_440;

/** The seasons' numbers (content/balance/seasons.ts). */
export interface SeasonBalance {
  readonly startDay: Readonly<Record<Season, number>>;
  readonly gardenYear: { readonly realDaysPerSeason: number; readonly startDay: number };
  readonly air: {
    readonly meanC: number;
    readonly yearSwingC: number;
    readonly warmestDay: number;
    readonly warmestSolarMin: number;
    readonly dayRangeC: { readonly mean: number; readonly yearSwing: number };
    readonly weather: Readonly<
      Record<WeatherKind, { readonly shiftC: number; readonly range: number }>
    >;
    readonly snowMaxC: number;
  };
  readonly soil: SoilBalance;
}

/** The soil's answer to the air (content/balance/seasons.ts, M4-02). */
export interface SoilBalance {
  readonly warmerC: number;
  readonly yearSwingShare: number;
  readonly yearDampingMm: number;
  readonly dayDampingMm: number;
  readonly weatherDampingMm: number;
}

/** Tells the season at a moment of the garden's time (M4-01). */
export interface SeasonOf {
  seasonAt(worldMs: number): Season;
}

/** Tells the air by the ground at a moment of the garden's time, in a weather (M4-01b, °C). */
export interface AirOf {
  airAt(worldMs: number, weather: WeatherKind): number;
}

/** Tells the soil's temperature at a depth (mm) and a moment of the garden's time (M4-02, °C). */
export interface SoilOf {
  soilAt(depthMm: number, worldMs: number, weather: WeatherKind): number;
  /** The season's soil there, without the day's wave and the weather (M4-02b). */
  seasonSoilAt(depthMm: number, worldMs: number): number;
}

/** A summer's day's air in the garden before the seasons came (°C). */
const SUMMER_AIR_C = 20;

/** The garden before the seasons came: always summer (tests and the measurement scene). */
export const ALWAYS_SUMMER: SeasonOf & AirOf & SoilOf = {
  seasonAt: () => 'summer',
  airAt: () => SUMMER_AIR_C,
  soilAt: (_depthMm, _worldMs, weather) => SEASON_BALANCE.summerSoilC[weather],
  seasonSoilAt: () => SEASON_BALANCE.summerSoilC.overcast,
};

/** A day of the year brought into 0 … 365. */
export function wrapYearDay(day: number): number {
  return ((day % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** A date in a year of 365 days: month 1 … 12, day 1 … 31. */
export interface MonthDay {
  readonly month: number;
  readonly day: number;
}

/** The date of a day of the year (0 for 1 January). */
export function monthDayOf(yearDay: number): MonthDay {
  let day = Math.floor(wrapYearDay(yearDay));
  for (let month = 0; month < MONTH_DAYS.length; month++) {
    const length = MONTH_DAYS[month] ?? 31;
    if (day < length) return { month: month + 1, day: day + 1 };
    day -= length;
  }
  return { month: 12, day: 31 };
}

/** The day of the year (0 for 1 January) of a date; 29 February counts as 1 March. */
export function yearDayOf(month: number, day: number): number {
  let total = 0;
  for (let m = 0; m < month - 1 && m < MONTH_DAYS.length; m++) total += MONTH_DAYS[m] ?? 31;
  return Math.min(total + day - 1, DAYS_PER_YEAR - 1);
}

/** The season of a day of the year (0 for 1 January, with the fraction). */
export function seasonOf(yearDay: number, balance: SeasonBalance): Season {
  const { spring, summer, autumn, winter } = balance.startDay;
  const day = wrapYearDay(yearDay);
  if (day >= winter || day < spring) return 'winter';
  if (day >= autumn) return 'autumn';
  return day >= summer ? 'summer' : 'spring';
}

/** How far into its season a day is, 0 … 1. */
export function seasonProgress(yearDay: number, balance: SeasonBalance): number {
  const season = seasonOf(yearDay, balance);
  const start = balance.startDay[season];
  const next = balance.startDay[SEASONS[(SEASONS.indexOf(season) + 1) % SEASONS.length] ?? season];
  const length = wrapYearDay(next - start) || DAYS_PER_YEAR;
  return wrapYearDay(yearDay - start) / length;
}

/** The third of its season a day falls in. */
export function seasonPartOf(yearDay: number, balance: SeasonBalance): SeasonPart {
  const progress = seasonProgress(yearDay, balance);
  return progress < 1 / 3 ? 'early' : progress < 2 / 3 ? 'mid' : 'late';
}

/**
 * The air by the ground (°C) on a day of the year, at a solar time of day (minutes), in a
 * weather: the year's wave, the day's wave around it, and the weather's shift. Pure, so the
 * same hour has the same air live and while the player is away.
 */
export function airTemperatureC(
  yearDay: number,
  solarMin: number,
  weather: WeatherKind | null,
  balance: SeasonBalance,
): number {
  const air = balance.air;
  const year = Math.cos((2 * Math.PI * (yearDay - air.warmestDay)) / DAYS_PER_YEAR);
  const shade = air.weather[weather ?? 'clear'];
  const range = (air.dayRangeC.mean + air.dayRangeC.yearSwing * year) * shade.range;
  const day = Math.cos((2 * Math.PI * (solarMin - air.warmestSolarMin)) / MINUTES_PER_DAY);
  const temperature = air.meanC + air.yearSwingC * year + shade.shiftC + (range / 2) * day;
  return weather === 'snow' ? Math.min(temperature, air.snowMaxC) : temperature;
}
