import type { WeatherKind } from '../climate/Weather';
import { LACK_THIRST } from '../colony/Hardship';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** The colony's water numbers (content/balance/weather.ts). */
export interface HydrationBalance {
  /** Soil water taken in at most, as a share of the daily use. */
  readonly soilIntake: number;
  /** The daily use in each weather, against a clear day. */
  readonly useFactor: Readonly<Record<WeatherKind, number>>;
  /** The chambers' moisture: none from the soil below `dry`, all it may from `moist`. */
  readonly chambers: { readonly dry: number; readonly moist: number };
  /** Soil water fills the store up to this many days of use (the full meter). */
  readonly fullBioDays: number;
}

/**
 * The ants drink (M1-09, ADR-0027). The colony uses its species' daily water, more in dry and
 * hot weather; it takes water in from the nest's soil, the more the moister the chambers, up
 * to a full meter. Rain drops the foragers bring home go in on top (`WorldOps`).
 *
 * In one step the rate is constant: the store moves linearly towards empty or full and stops
 * there, so the result does not depend on the step size. Without a garden the ants only use.
 * The use is the difficulty's share of the real one, and what the colony could not drink is
 * noted in its hardship (M2-03).
 */
export class Hydration implements Rule {
  readonly id = 'hydration';
  readonly #balance: HydrationBalance;

  constructor(balance: HydrationBalance) {
    const { dry, moist } = balance.chambers;
    if (!(moist > dry)) throw new RangeError('A moist chamber must be moister than a dry one');
    this.#balance = balance;
  }

  apply({ colony, species, climate, difficulty }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const { population, stores, hardship } = colony;
    hardship.short[LACK_THIRST] = 0;
    const daily = species.colonyNeed(population, 'water', colony.restingWorkers);
    if (daily <= 0) return;
    const b = this.#balance;
    // The difficulty's share of the real use (M2-03); the soil gives what it gives.
    // In the cold the ants lose less water too (M4-02).
    // Their waxy coat keeps it in (M5-04b).
    const kept = difficulty.consumptionScale * colony.appetite * colony.projects.skills.water;
    const use = (climate ? b.useFactor[climate.weather] : 1) * kept;
    const wet = climate
      ? (climate.nestMoisture - b.chambers.dry) / (b.chambers.moist - b.chambers.dry)
      : 0;
    const share = Math.max(0, Math.min(1, wet));
    const days = dtBio / MS_PER_DAY;
    const net = daily * (b.soilIntake * share - use) * days;
    if (net < 0) {
      // What neither the soil nor the store gave is thirst, as a share of the step's use.
      const missing = -net - stores.withdraw('water', mg(-net));
      hardship.short[LACK_THIRST] = missing / (daily * use * days);
      return;
    }
    // The soil covers the use; it fills only up to a full meter.
    const room = daily * b.fullBioDays - stores.amount('water');
    if (room > 0) stores.deposit('water', mg(Math.min(net, room)));
  }
}
