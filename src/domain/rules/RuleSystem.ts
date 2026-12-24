import { COLD_BALANCE } from '@content/balance/cold';
import { STORY_BALANCE } from '@content/balance/story';
import type { ChamberWarmth } from '../climate/ChamberWarmth';
import { appetiteAt, type ColdBalance } from '../climate/Cold';
import type { Moisture } from '../climate/Moisture';
import type { MoistureRules } from '../climate/MoistureRules';
import type { WeatherKind } from '../climate/Weather';
import type { WinterQuarters } from '../climate/WinterQuarters';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import { type BioMs, bioMs } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import { broodDryingFactor, coldSaving } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { spellAppetite } from '../story/WinterSpell';
import { ALWAYS_SUMMER } from '../time/Season';
import type { ClimateNow, Rule, RuleContext } from './Rule';

/** The rules' context, filled in place each run. */
interface MutableContext {
  colony: Colony;
  species: SpeciesProfile;
  difficulty: DifficultyPolicy;
  climate: ClimateNow | null;
  bioMs: BioMs;
  events: EventSink;
  rescueTo: number;
}

/**
 * Runs the colony's rules once per economy period (1 s), in their fixed order, with the
 * biological time since the last run. Without a colony it waits. Where the game has weather
 * (M1-09), the rules see it and the moisture of the nest's chambers: where the young lie, the
 * store chamber, and every zone (M2-02).
 */
/** How many of the colony's workers rest as the reserve now, and eat less (M2-07g). */
export interface RestingCount {
  of(state: SimState): number;
}

/** The nest's chambers' temperature and what the cold does to the colony (M4-02). */
export interface RuleWarmth {
  readonly chambers: ChamberWarmth;
  readonly cold: ColdBalance;
  /** Where the colony winters (M4-02b); without it, it never gathers. */
  readonly winter?: WinterQuarters;
}

export class RuleSystem implements SimSystem {
  readonly id = 'economy';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #rules: readonly Rule[];
  readonly #species: SpeciesProfile;
  readonly #difficulty: DifficultyPolicy;
  readonly #moisture: MoistureRules | null;
  readonly #resting: RestingCount | null;
  readonly #warmth: RuleWarmth | null;
  /** Made once per colony, so a run allocates nothing. */
  #context: MutableContext | null = null;
  readonly #climate: {
    weather: WeatherKind;
    nestMoisture: number;
    broodMoisture: number;
    zoneMoisture: Float64Array;
    zoneC: Float64Array;
  };

  constructor(
    rules: readonly Rule[],
    species: SpeciesProfile,
    difficulty: DifficultyPolicy,
    moisture: MoistureRules | null = null,
    resting: RestingCount | null = null,
    warmth: RuleWarmth | null = null,
  ) {
    this.#rules = rules;
    this.#resting = resting;
    this.#warmth = warmth;
    this.#species = species;
    this.#difficulty = difficulty;
    this.#moisture = moisture;
    this.#climate = {
      weather: 'clear',
      nestMoisture: 0,
      broodMoisture: 0,
      zoneMoisture: new Float64Array(moisture?.layout.zones.length ?? 0),
      zoneC: new Float64Array(0),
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
        rescueTo: -1,
      };
    }
    const ctx = this.#context;
    // Before the rules eat: who rests as the reserve, from the split as it is now (M2-07g).
    colony.restingWorkers = this.#resting ? this.#resting.of(context.state) : 0;
    ctx.bioMs = context.bioMs;
    ctx.events = context.events;
    ctx.rescueTo = context.state.temporary?.rescue?.to ?? -1;
    const worldMs = context.state.clock.worldMs;
    ctx.climate = weather ? this.#readClimate(weather.kind, moisture, colony, worldMs) : null;
    colony.appetite = weather ? this.#appetite(colony, worldMs, weather.kind, context.events) : 1;
    this.#winterStores(context.state, colony, worldMs);
    const ruleContext: RuleContext = ctx;
    for (const rule of this.#rules) rule.apply(ruleContext, context.dtBio);
  }

  /**
   * The winter's stores (M10-02): kept back in autumn and winter; behind a sealed entrance the
   * wintering colony burns less.
   */
  #winterStores(state: SystemContext['state'], colony: Colony, worldMs: number): void {
    const season = state.season?.seasonAt(worldMs);
    colony.hoarding = season === 'autumn' || season === 'winter';
    const sealed = state.temporary?.seal.shut ?? false;
    if (colony.winterZone >= 0 && sealed) colony.appetite *= 1 - COLD_BALANCE.stores.sealedSaving;
    colony.appetite *= spellAppetite(state.story, worldMs, sealed, STORY_BALANCE.winter);
  }

  /** The weather and the soil's moisture the rules see: the nest's, the brood's, by zone. */
  #readClimate(kind: WeatherKind, moisture: Moisture | null, colony: Colony, worldMs: number) {
    const climate = this.#climate;
    climate.weather = kind;
    const rules = this.#moisture;
    let brood = 1;
    let store = 1;
    if (moisture && rules) {
      const drying = broodDryingFactor(colony.projects);
      brood = rules.nursery(moisture, colony.brood, colony.queen?.chamber ?? 0, drying);
      store = rules.chamber(moisture, 'store');
      // A chamber dug (M3-02) is one zone more: rare, so the array grows then.
      if (climate.zoneMoisture.length !== rules.layout.zones.length) {
        climate.zoneMoisture = new Float64Array(rules.layout.zones.length);
      }
      const zones = climate.zoneMoisture;
      for (let z = 0; z < zones.length; z++) zones[z] = rules.zone(moisture, z);
    } else {
      climate.zoneMoisture.fill(1);
    }
    climate.nestMoisture = (brood + store) / 2;
    climate.broodMoisture = brood;
    climate.zoneC = this.#zoneC(kind, worldMs, climate.zoneMoisture.length, climate.zoneC);
    return climate;
  }

  /**
   * The chambers' temperature (M4-02): the soil's at their depth now; before the seasons, a
   * summer nest's by the weather in every chamber.
   */
  #zoneC(kind: WeatherKind, worldMs: number, zones: number, previous: Float64Array) {
    const warmth = this.#warmth;
    if (warmth) return warmth.chambers.read(worldMs, kind).zoneC;
    const out = previous.length === zones ? previous : new Float64Array(zones);
    out.fill(ALWAYS_SUMMER.soilAt(0, 0, kind));
    return out;
  }

  /**
   * What the colony burns now, for its warmest chamber (M4-02), less in a crowded winter
   * chamber (M4-02b); 1 before the seasons.
   */
  #appetite(colony: Colony, worldMs: number, kind: WeatherKind, events: EventSink): number {
    const warmth = this.#warmth;
    if (!warmth) return 1;
    const cold = appetiteAt(warmth.chambers.read(worldMs, kind).warmestC, warmth.cold);
    // Winter fat: in the cold the ants burn less still (M5-04).
    const appetite = cold < 1 ? cold * (1 - coldSaving(colony.projects)) : cold;
    const winter = warmth.winter;
    if (!winter) return appetite;
    winter.update(colony, events);
    return winter.appetite(colony, appetite);
  }
}
