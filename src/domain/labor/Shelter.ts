import type { WeatherKind } from '../climate/Weather';
import type { SimState } from '../sim/SimState';
import type { DirectiveView } from './LaborSystems';
import type { WeatherPace } from './WeatherPace';

/**
 * What keeps the ants in: rain (M1-09), the midday rest in drought or heat while they follow
 * the time of day (M1-12), a decision note's answer (M2-06b), or air too cold (M4-02).
 */
export class Shelter {
  readonly #weather: readonly WeatherKind[];
  readonly #directives: Pick<DirectiveView, 'stayIn'> | null;
  readonly #cold: Pick<WeatherPace, 'tooColdOut'> | null;

  constructor(
    weather: readonly WeatherKind[],
    directives: Pick<DirectiveView, 'stayIn'> | null = null,
    cold: Pick<WeatherPace, 'tooColdOut'> | null = null,
  ) {
    this.#weather = weather;
    this.#directives = directives;
    this.#cold = cold;
  }

  keepsIn(state: SimState): boolean {
    return (
      (state.weather !== null && this.#weather.includes(state.weather.kind)) ||
      (state.day?.middayRest ?? false) ||
      (this.#directives?.stayIn(state) ?? false) ||
      (this.#cold?.tooColdOut(state) ?? false)
    );
  }
}
