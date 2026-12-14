import type { MoistureRules } from '../climate/MoistureRules';
import type { WeatherKind } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import { type BioMs, bioMs } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { ClimateNow, Rule, RuleContext } from './Rule';

/** The rules' context, filled in place each run. */
interface MutableContext {
  colony: Colony;
  species: SpeciesProfile;
  difficulty: DifficultyPolicy;
  climate: ClimateNow | null;
  bioMs: BioMs;
  events: EventSink;
}

/**
 * Runs the colony's rules once per economy period (1 s), in their fixed order, with the
 * biological time since the last run. Without a colony it waits. Where the game has weather
 * (M1-09), the rules see it and the moisture of the nest's chambers: where the young lie, the
 * store chamber, and every zone (M2-02).
 */
export class RuleSystem implements SimSystem {
  readonly id = 'economy';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #rules: readonly Rule[];
  readonly #species: SpeciesProfile;
  readonly #difficulty: DifficultyPolicy;
  readonly #moisture: MoistureRules | null;
  /** Made once per colony, so a run allocates nothing. */
  #context: MutableContext | null = null;
  readonly #climate: {
    weather: WeatherKind;
    nestMoisture: number;
    broodMoisture: number;
    readonly zoneMoisture: Float64Array;
  };

  constructor(
    rules: readonly Rule[],
    species: SpeciesProfile,
    difficulty: DifficultyPolicy,
    moisture: MoistureRules | null = null,
  ) {
    this.#rules = rules;
    this.#species = species;
    this.#difficulty = difficulty;
    this.#moisture = moisture;
    this.#climate = {
      weather: 'clear',
      nestMoisture: 0,
      broodMoisture: 0,
      zoneMoisture: new Float64Array(moisture?.layout.zones.length ?? 0),
    };
  }

  update(context: SystemContext): void {
    const { colony, weather, moisture } = context.state;
    if (!colony) return;
    if (this.#context?.colony !== colony) {
      this.#context = {
        colony,
        species: this.#species,
        difficulty: this.#difficulty,
        climate: null,
        bioMs: bioMs(0),
        events: context.events,
      };
    }
    const ctx = this.#context;
    ctx.bioMs = context.bioMs;
    ctx.events = context.events;
    if (weather) {
      const climate = this.#climate;
      climate.weather = weather.kind;
      const rules = this.#moisture;
      let brood = 1;
      let store = 1;
      if (moisture && rules) {
        brood = rules.nursery(moisture, colony.brood, colony.queen?.chamber ?? 0);
        store = rules.chamber(moisture, 'store');
        const zones = climate.zoneMoisture;
        for (let z = 0; z < zones.length; z++) zones[z] = rules.zone(moisture, z);
      } else {
        climate.zoneMoisture.fill(1);
      }
      climate.nestMoisture = (brood + store) / 2;
      climate.broodMoisture = brood;
      ctx.climate = climate;
    } else {
      ctx.climate = null;
    }
    const ruleContext: RuleContext = ctx;
    for (const rule of this.#rules) rule.apply(ruleContext, context.dtBio);
  }
}
