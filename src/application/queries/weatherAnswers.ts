import { WEATHER_KINDS, type Weather, type WeatherKind } from '@domain/climate/Weather';
import type { WeatherChain } from '@domain/climate/WeatherChain';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { DewForecast, StormInfo, WeatherInfo } from '../SimulationPort';

/** When the dew lies, and how much each weather's night leaves (DayCycle, M5-02d). */
export interface DewParts {
  readonly beforeSunriseMin: number;
  readonly goneAfterSunriseMin: number;
  readonly strength: Readonly<Partial<Record<WeatherKind, number>>>;
}

/** The weather's chain and how far ahead the HUD looks (M1-09); the dew (M5-02d). */
export interface WeatherParts {
  readonly chain: WeatherChain;
  readonly forecastHours: number;
  readonly dew?: DewParts;
}

/**
 * The local time of day: the clock's own minute (not the debug panel's hold), and today's
 * sunrise (minutes since midnight).
 */
export interface DawnClock {
  readonly clockMin: number;
  readonly sunriseMin: number;
}

const MINUTES_PER_DAY = 24 * 60;
/** The next dawn is at most a day away: the chain is asked this many hours ahead. */
const DAWN_HOURS = 26;

/** The weather now and the forecast, as the port answers them (M1-09). */
export class WeatherAnswers {
  readonly #parts: WeatherParts;
  #ahead: WeatherKind[] = [];

  constructor(parts: WeatherParts) {
    this.#parts = parts;
  }

  info(weather: Weather, worldMs: number, day: DawnClock | null = null): WeatherInfo | null {
    const parts = this.#parts;
    if (weather.slot === null) return null;
    const hours = Math.max(parts.forecastHours, parts.dew ? DAWN_HOURS : 0);
    if (this.#ahead.length !== hours) this.#ahead = new Array<WeatherKind>(hours).fill('clear');
    parts.chain.forecast(weather, this.#ahead);
    const slotMs = parts.chain.slotMs;
    return {
      kind: weather.kind,
      since: weather.since,
      worldMs,
      forced: weather.forced,
      forecast: this.#ahead.slice(0, parts.forecastHours),
      hoursSeen: hoursSeen(weather),
      slotStart: weather.slot * slotMs,
      slotMs,
      sheltering: parts.chain.shelters(weather.kind),
      storm: stormInfo(weather, slotMs),
      dew: day && parts.dew ? this.#dew(parts.dew, weather, worldMs, day) : null,
    };
  }

  /**
   * The next dawn's dew (M5-02d): from the weather the chain will draw for the hour of
   * sunrise, as `DayCycle` lays it. Whole minutes, so it stays put while the clock runs.
   */
  #dew(dew: DewParts, weather: Weather, worldMs: number, day: DawnClock): DewForecast {
    const now = Math.floor(day.clockMin);
    let minutes = Math.round(day.sunriseMin) - now;
    if (minutes <= 0) minutes += MINUTES_PER_DAY;
    const sunrise = (Math.floor(worldMs / MS_PER_MINUTE) + minutes) * MS_PER_MINUTE;
    const hour = Math.floor(sunrise / this.#parts.chain.slotMs) - (weather.slot ?? 0) - 1;
    const kind = hour < 0 ? weather.kind : (this.#ahead[hour] ?? weather.kind);
    return {
      from: sunrise - dew.beforeSunriseMin * MS_PER_MINUTE,
      until: sunrise + dew.goneAfterSunriseMin * MS_PER_MINUTE,
      kind,
      strength: dew.strength[kind] ?? 0,
    };
  }
}

function hoursSeen(weather: Weather): Record<WeatherKind, number> {
  const hours = {} as Record<WeatherKind, number>;
  for (const kind of WEATHER_KINDS) hours[kind] = weather.hoursSeen(kind);
  return hours;
}

/** The cloudburst that has not passed yet. */
function stormInfo({ storm }: Weather, slotMs: number): StormInfo | null {
  if (!storm || storm.over) return null;
  return { fromMs: storm.fromSlot * slotMs, untilMs: (storm.toSlot + 1) * slotMs };
}
