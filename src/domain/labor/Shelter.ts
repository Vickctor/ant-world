import type { WeatherKind } from '../climate/Weather';
import type { SimState } from '../sim/SimState';
import type { DirectiveView } from './LaborSystems';

/**
 * What keeps the ants in: rain (M1-09), the midday rest in drought or heat while they follow
 * the time of day (M1-12), or a decision note's answer (M2-06b).
 */
export class Shelter {
  readonly #weather: readonly WeatherKind[];
  readonly #directives: Pick<DirectiveView, 'stayIn'> | null;

  constructor(
    weather: readonly WeatherKind[],
    directives: Pick<DirectiveView, 'stayIn'> | null = null,
  ) {
    this.#weather = weather;
    this.#directives = directives;
  }

  keepsIn(state: SimState): boolean {
    return (
      (state.weather !== null && this.#weather.includes(state.weather.kind)) ||
      (state.day?.middayRest ?? false) ||
      (this.#directives?.stayIn(state) ?? false)
    );
  }
}
