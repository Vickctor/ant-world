import { WEATHER_KINDS, type Weather, type WeatherKind } from '@domain/climate/Weather';
import type { WeatherChain } from '@domain/climate/WeatherChain';
import type { WeatherInfo } from '../SimulationPort';

/** The weather's chain and how far ahead the HUD looks (M1-09). */
export interface WeatherParts {
  readonly chain: WeatherChain;
  readonly forecastHours: number;
}

/** The weather now and the forecast, as the port answers them (M1-09). */
export class WeatherAnswers {
  readonly #parts: WeatherParts;
  #forecast: WeatherKind[] = [];

  constructor(parts: WeatherParts) {
    this.#parts = parts;
  }

  info(weather: Weather, worldMs: number): WeatherInfo | null {
    const parts = this.#parts;
    if (weather.slot === null) return null;
    if (this.#forecast.length !== parts.forecastHours) {
      this.#forecast = new Array<WeatherKind>(parts.forecastHours).fill('clear');
    }
    parts.chain.forecast(weather, this.#forecast);
    const slotMs = parts.chain.slotMs;
    return {
      kind: weather.kind,
      since: weather.since,
      worldMs,
      forced: weather.forced,
      forecast: [...this.#forecast],
      hoursSeen: hoursSeen(weather),
      slotStart: weather.slot * slotMs,
      slotMs,
      sheltering: parts.chain.shelters(weather.kind),
    };
  }
}

function hoursSeen(weather: Weather): Record<WeatherKind, number> {
  const hours = {} as Record<WeatherKind, number>;
  for (const kind of WEATHER_KINDS) hours[kind] = weather.hoursSeen(kind);
  return hours;
}
