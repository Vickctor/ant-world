import type { WeatherKind } from '../climate/Weather';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { type EpochMs, epochMs } from '../core/units';
import type { Calendar } from './Calendar';
import {
  type AirOf,
  airTemperatureC,
  DAYS_PER_YEAR,
  SEASONS,
  type Season,
  type SeasonBalance,
  type SeasonOf,
  type SoilOf,
  seasonOf,
  wrapYearDay,
} from './Season';
import { seasonSoilC, soilTemperatureC } from './SoilTemperature';

const MS_PER_DAY = 86_400_000;
const MINUTES_PER_DAY = 1_440;

/** How a game's year passes (M4-01, ADR-0034): the garden year, or the real calendar. */
export const CALENDAR_MODES = ['garden', 'real'] as const;
export type CalendarMode = (typeof CALENDAR_MODES)[number];

/** A game's year, fixed for its life (`config.calendar`). */
export interface CalendarSetup {
  readonly mode: CalendarMode;
  /** The garden year's first moment (garden time, ms): its start day begins then. */
  readonly originMs: number;
}

/** What the save keeps of the year besides the config: the debug panel's date shift. */
export interface SavedSeason {
  readonly shiftDays: number;
}

/**
 * The game's calendar (M4-01): the player's clock for the time of day, and the year as the
 * game's mode says. In a garden year the day of the year runs from its start day at
 * `365 / (4 × realDaysPerSeason)` days a day of wall time; in the real calendar it is the
 * player's date. Either way the debug panel may shift it. Everything that asks for a day of
 * the year (the sun, the weather, the food) asks this, so it is the same live and away.
 */
export class SeasonClock implements Calendar, SeasonOf, AirOf, SoilOf, Hashable {
  readonly #base: Calendar;
  readonly #setup: CalendarSetup;
  readonly #balance: SeasonBalance;
  readonly #speed: number;
  #shiftDays: number;

  constructor(
    base: Calendar,
    setup: CalendarSetup,
    saved: SavedSeason | null,
    balance: SeasonBalance,
  ) {
    this.#base = base;
    this.#setup = setup;
    this.#balance = balance;
    this.#speed = DAYS_PER_YEAR / (SEASONS.length * balance.gardenYear.realDaysPerSeason);
    this.#shiftDays = saved?.shiftDays ?? 0;
  }

  get mode(): CalendarMode {
    return this.#setup.mode;
  }

  /** Debug: how many days the date is shifted by. */
  get shiftDays(): number {
    return this.#shiftDays;
  }

  minuteOfDay(at: EpochMs): number {
    return this.#base.minuteOfDay(at);
  }

  daylightSavingMin(at: EpochMs): number {
    return this.#base.daylightSavingMin(at);
  }

  dayOfYear(at: EpochMs): number {
    return Math.floor(this.yearDay(at));
  }

  /** The day of the year at `at`, with the fraction (0 for the start of 1 January). */
  yearDay(at: number): number {
    const setup = this.#setup;
    const day =
      setup.mode === 'garden'
        ? this.#balance.gardenYear.startDay + ((at - setup.originMs) / MS_PER_DAY) * this.#speed
        : this.#base.dayOfYear(epochMs(at)) + this.#base.minuteOfDay(epochMs(at)) / MINUTES_PER_DAY;
    return wrapYearDay(day + this.#shiftDays);
  }

  seasonAt(worldMs: number): Season {
    return seasonOf(this.yearDay(worldMs), this.#balance);
  }

  airAt(worldMs: number, weather: WeatherKind): number {
    return airTemperatureC(this.yearDay(worldMs), this.#solarMin(worldMs), weather, this.#balance);
  }

  soilAt(depthMm: number, worldMs: number, weather: WeatherKind): number {
    const day = this.yearDay(worldMs);
    return soilTemperatureC(day, this.#solarMin(worldMs), weather, depthMm, this.#balance);
  }

  seasonSoilAt(depthMm: number, worldMs: number): number {
    return seasonSoilC(this.yearDay(worldMs), depthMm, this.#balance);
  }

  /** The solar time of day at `worldMs` (minutes): the clock's, less daylight saving. */
  #solarMin(worldMs: number): number {
    const at = epochMs(worldMs);
    return this.#base.minuteOfDay(at) - this.#base.daylightSavingMin(at);
  }

  /**
   * Debug: shifts the date so that `at` falls on `day` of the year (its start), or undoes the
   * shift with null; the year runs on from there. False if nothing changed.
   */
  setDate(day: number | null, at: number): boolean {
    const shift =
      day === null ? 0 : this.#shiftDays + wrapYearDay(Math.floor(day) - this.yearDay(at));
    if (shift === this.#shiftDays) return false;
    this.#shiftDays = wrapYearDay(shift);
    return true;
  }

  save(): SavedSeason {
    return { shiftDays: this.#shiftDays };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#shiftDays);
  }
}
