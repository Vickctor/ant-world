import type { WeatherKind } from '../climate/Weather';
import type { OrderCause } from '../notes/DirectiveLens';
import type { SimState } from '../sim/SimState';
import type { DirectiveView } from './LaborSystems';
import type { WeatherPace } from './WeatherPace';

/** What of the sky and the day keeps everyone in (M10-12). */
export type SkyCause = 'weather' | 'midday' | 'cold';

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
    return this.#skyCause(state) !== null || (this.#directives?.stayIn(state) ?? false);
  }

  /** Whether the sky alone keeps them in, whatever the player orders. */
  skyKeepsIn(state: SimState): boolean {
    return this.#skyCause(state) !== null;
  }

  /** Whether the rain is all that keeps them in: under a roof they may go (M8-02). */
  onlyRain(state: SimState): boolean {
    if (this.#skyCause(state) !== 'weather' || state.day?.middayRest) return false;
    return !this.#cold?.tooColdOut(state) && !this.#directives?.stayIn(state);
  }

  /** What keeps them in, the player's own orders first (M10-12); null when nothing does. */
  cause(
    state: SimState,
    orders: (state: SimState) => OrderCause | null,
  ): OrderCause | SkyCause | null {
    return orders(state) ?? this.#skyCause(state);
  }

  #skyCause(state: SimState): SkyCause | null {
    if (state.weather !== null && this.#weather.includes(state.weather.kind)) return 'weather';
    if (state.day?.middayRest) return 'midday';
    return this.#cold?.tooColdOut(state) ? 'cold' : null;
  }
}
