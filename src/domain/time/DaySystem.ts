import { mg } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { REGION_SURFACE } from '../world/Region';
import type { Calendar } from './Calendar';
import type { DayBalance } from './DayCycle';

const MS_PER_HOUR = 3_600_000;

/**
 * The garden's time of day (M1-12, ADR-0030), once a second after the weather: works the
 * `DayCycle` out from the garden's clock, and lets the ants outside drink the dew. An ant in
 * the garden drinks `mgPerAntHour` in an hour of full dew, motion time, as the foragers' trips
 * run; the water goes into the stores up to a full meter (`fullBioDays` of the colony's use).
 * The rate is constant within a run, so the result does not depend on the step size.
 */
export class DaySystem implements SimSystem {
  readonly id = 'day';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #calendar: Calendar;
  readonly #balance: DayBalance;
  readonly #species: SpeciesProfile;
  readonly #fullBioDays: number;

  constructor(
    calendar: Calendar,
    balance: DayBalance,
    species: SpeciesProfile,
    fullBioDays: number,
  ) {
    this.#calendar = calendar;
    this.#balance = balance;
    this.#species = species;
    this.#fullBioDays = fullBioDays;
  }

  /** Works the time of day out at once, so the first frame already shows it; drinks nothing. */
  settle(state: SimState): void {
    state.day?.update(state.clock.worldMs, this.#calendar, state.weather?.kind ?? null);
  }

  update(context: SystemContext): void {
    const { day, weather, clock, colony, labor } = context.state;
    if (!day) return;
    day.update(clock.worldMs, this.#calendar, weather?.kind ?? null);
    if (day.dew <= 0 || !colony || !labor || context.dtSim <= 0) return;
    const outside = labor.countIn(REGION_SURFACE);
    if (outside === 0) return;
    const { stores, population } = colony;
    const room =
      this.#species.colonyNeed(population, 'water') * this.#fullBioDays - stores.amount('water');
    if (room <= 0) return;
    const drunk =
      (day.dew * this.#balance.dew.mgPerAntHour * outside * context.dtSim) / MS_PER_HOUR;
    stores.deposit('water', mg(Math.min(drunk, room)));
  }
}
