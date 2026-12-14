import type { MoistureRules } from '../climate/MoistureRules';
import type { WeatherKind } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { Rule, RuleContext } from './Rule';

/** The rules' context, filled in place each run. */
interface MutableContext {
  colony: Colony;
  species: SpeciesProfile;
  climate: { weather: WeatherKind; nestMoisture: number } | null;
}

/**
 * Runs the colony's rules once per economy period (1 s), in their fixed order, with the
 * biological time since the last run. Without a colony it waits. Where the game has weather
 * (M1-09), the rules see it and the moisture of the nest's chambers (brood and store).
 */
export class RuleSystem implements SimSystem {
  readonly id = 'economy';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #rules: readonly Rule[];
  readonly #species: SpeciesProfile;
  readonly #moisture: MoistureRules | null;
  /** Made once per colony, so a run allocates nothing. */
  #context: MutableContext | null = null;
  readonly #climate = { weather: 'clear' as WeatherKind, nestMoisture: 0 };

  constructor(
    rules: readonly Rule[],
    species: SpeciesProfile,
    moisture: MoistureRules | null = null,
  ) {
    this.#rules = rules;
    this.#species = species;
    this.#moisture = moisture;
  }

  update(context: SystemContext): void {
    const { colony, weather, moisture } = context.state;
    if (!colony) return;
    if (this.#context?.colony !== colony) {
      this.#context = { colony, species: this.#species, climate: null };
    }
    const ctx = this.#context;
    if (weather) {
      const climate = this.#climate;
      climate.weather = weather.kind;
      climate.nestMoisture =
        moisture && this.#moisture
          ? (this.#moisture.chamber(moisture, 'brood') +
              this.#moisture.chamber(moisture, 'store')) /
            2
          : 1;
      ctx.climate = climate;
    } else {
      ctx.climate = null;
    }
    const ruleContext: RuleContext = ctx;
    for (const rule of this.#rules) rule.apply(ruleContext, context.dtBio);
  }
}
