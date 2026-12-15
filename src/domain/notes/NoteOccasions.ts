import type { WeatherKind } from '../climate/Weather';
import type { WeatherChain } from '../climate/WeatherChain';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { SimState } from '../sim/SimState';
import type { NoteOccasion } from './NoteOption';

/** When an occasion is over (content/balance/notes.ts). */
export interface OccasionRules {
  /** Rain counts as coming when it begins within this many hours. */
  readonly rainWithinHours: number;
  /** The protein meter is back once it reaches this level (0 … 100)… */
  readonly proteinRecoverAt: number;
  /** …and the nest clean again once its cleanliness meter does. */
  readonly wasteRecoverAt: number;
  /** The weather that keeps the ants in (rain). */
  readonly shelter: readonly WeatherKind[];
  /** How long an hour of weather is (garden time, ms). */
  readonly weatherSlotMs: number;
}

/**
 * Whether a note's occasion still holds, as the model sees it (M2-06b, ADR-0039): whether an
 * answer still makes sense, and when a shift is over. Rain is over once it falls; protein
 * and waste once their meter is back. Asks the weather's chain for the coming hours, as the
 * forecast does.
 */
export class NoteOccasions {
  readonly #rules: OccasionRules;
  readonly #chain: WeatherChain;
  readonly #needs: NeedsEvaluator;
  readonly #coming: WeatherKind[];

  constructor(rules: OccasionRules, chain: WeatherChain, needs: NeedsEvaluator) {
    this.#rules = rules;
    this.#chain = chain;
    this.#needs = needs;
    this.#coming = new Array<WeatherKind>(rules.rainWithinHours).fill('clear');
  }

  /** Whether `occasion` still holds: rain still to come, protein or cleanliness not yet back. */
  holds(state: SimState, occasion: NoteOccasion): boolean {
    const colony = state.colony;
    if (!colony || colony.population.countBy('worker') === 0) return false;
    if (occasion === 'rain') return this.rainStart(state) !== null;
    if (occasion === 'protein') {
      return this.#needs.levelOf(colony, 'protein') < this.#rules.proteinRecoverAt;
    }
    return this.#needs.cleanlinessOf(colony) < this.#rules.wasteRecoverAt;
  }

  /** Whether it rains (or keeps the ants in) now. */
  raining(state: SimState): boolean {
    const weather = state.weather;
    return weather !== null && this.#rules.shelter.includes(weather.kind);
  }

  /**
   * When the coming rain begins (garden time, ms): the first hour of rain within
   * `rainWithinHours`; null while it rains already, or with none coming.
   */
  rainStart(state: SimState): number | null {
    const weather = state.weather;
    if (!weather || weather.slot === null || this.raining(state)) return null;
    this.#chain.forecast(weather, this.#coming);
    for (let h = 0; h < this.#coming.length; h++) {
      const kind = this.#coming[h];
      const start = (weather.slot + 1 + h) * this.#rules.weatherSlotMs;
      if (kind !== undefined && this.#rules.shelter.includes(kind) && start > state.clock.worldMs) {
        return start;
      }
    }
    return null;
  }
}
