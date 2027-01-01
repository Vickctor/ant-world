import type { Simulation } from '@domain/sim/Simulation';
import { feastInfo } from '../feastInfo';
import { groundsInfo } from '../groundsInfo';
import type { QueryResults } from '../SimulationPort';
import { webInfo } from '../webInfo';
import { wildsInfo } from '../wildsInfo';
import type { FlightAnswers } from './FlightAnswers';
import type { MoistureAnswers } from './moistureAnswers';
import { WeatherAnswers, type WeatherParts } from './weatherAnswers';

export type OutdoorQuery =
  ('Weather' | 'Moisture' | 'Feast') | ('Web' | 'Wilds' | 'Grounds' | 'Flight');

/**
 * What the port answers of the outdoors: the weather, the moisture it brings, the feast in the
 * forest (M5-03b), the web, the areas (M7), and the nuptial flight (M6).
 */
export class OutdoorAnswers {
  readonly #simulation: Simulation;
  readonly #moisture: MoistureAnswers;
  readonly #weather: WeatherAnswers | null;
  readonly #flight: FlightAnswers | undefined;

  constructor(
    simulation: Simulation,
    moisture: MoistureAnswers,
    parts: { readonly weather?: WeatherParts | null; readonly flight?: FlightAnswers },
  ) {
    this.#simulation = simulation;
    this.#moisture = moisture;
    this.#weather = parts.weather ? new WeatherAnswers(parts.weather) : null;
    this.#flight = parts.flight;
  }

  info(type: OutdoorQuery): QueryResults[OutdoorQuery] {
    const sim = this.#simulation;
    switch (type) {
      case 'Feast':
        return feastInfo(sim);
      case 'Web':
        return webInfo(sim);
      case 'Wilds':
        return wildsInfo(sim);
      case 'Grounds':
        return groundsInfo(sim);
      case 'Flight':
        return this.#flight?.info(sim.state) ?? null;
      case 'Moisture':
        return this.#moisture.info();
      case 'Weather':
        return this.#weatherInfo();
    }
  }

  #weatherInfo(): QueryResults['Weather'] {
    const { weather, clock, day } = this.#simulation;
    return weather && this.#weather ? this.#weather.info(weather, clock.worldMs, day) : null;
  }
}
