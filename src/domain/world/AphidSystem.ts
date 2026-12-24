import type { WeatherKind } from '../climate/Weather';
import type { EventSink } from '../core/DomainEvent';
import { MS_PER_HOUR } from '../core/units';
import type { AphidHunt } from '../prey/AphidHunt';
import type { PreyVisit } from '../prey/Prey';
import type { ColonyProjects } from '../projects/ColonyProjects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { AphidCold } from './AphidCold';
import type { AphidBalance, AphidColony, AphidLot } from './AphidColony';
import { barnShare, honeydewUnderBarn, rainUnderBarn } from './aphidBarn';
import { milkingFactor, unguardedShare } from './aphidUpgrades';

/** How many ants are tending the aphids on a plant now (the colony's work knows). */
export interface AphidTending {
  tendersAt(plant: number): number;
}

/** Nobody tends: a garden without a colony. */
export const NO_TENDING: AphidTending = { tendersAt: () => 0 };

const NO_PREY: readonly PreyVisit[] = [];

/**
 * The garden's aphids (M1-07, ADR-0025): once a second every colony is brought up to the
 * start of the garden's current time slot, tended as far as ants stand by it now. Rain washes
 * some off, fewer under the ants' barn (M3-02b, ADR-0057): each garden hour with the weather it
 * had. The colony's own closed forms make the result independent of how often this runs, and
 * the slots of where within one the step falls.
 */
export class AphidSystem implements SimSystem {
  readonly id = 'aphids';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #balance: AphidBalance;
  readonly #tending: AphidTending;
  readonly #washPerMs: number;
  readonly #hunt: AphidHunt | null;
  readonly #cold: AphidCold | null;
  readonly #lot: AphidLot = { lossPerMs: 0, honeydewFactor: 1, growth: 1, layPerMs: 0 };

  /** `hunt`: what the ladybird larvae eat (MS-08). */
  constructor(balance: AphidBalance, tending: AphidTending, hunt: AphidHunt | null = null) {
    if (!(balance.rainWashPerHour >= 0 && balance.rainWashPerHour < 1)) {
      throw new RangeError(`Bad rain loss: ${balance.rainWashPerHour}`);
    }
    this.#balance = balance;
    this.#tending = tending;
    this.#hunt = hunt;
    this.#cold = balance.winter ? new AphidCold(balance.winter) : null;
    this.#washPerMs = -Math.log(1 - balance.rainWashPerHour) / MS_PER_HOUR;
  }

  update(context: SystemContext): void {
    const { state } = context;
    const aphids = state.aphids;
    if (!aphids) return;
    const slot = this.#balance.slotMs;
    const now = Math.floor(state.clock.worldMs / slot) * slot;
    for (const colony of aphids.colonies) {
      const shown = colony.shown;
      const eggs = Math.round(colony.eggs);
      this.#advance(colony, now, state, context.events);
      if (colony.shown !== shown || Math.round(colony.eggs) !== eggs) aphids.touch();
    }
  }

  /**
   * Brings `colony` up to `now`, hour by hour with each hour's weather, and split where a
   * ladybird larva begins or stops eating (MS-08).
   */
  #advance(colony: AphidColony, now: number, state: SimState, events: EventSink): void {
    const { weather } = state;
    const hunt = this.#hunt;
    const prey = state.prey?.items ?? NO_PREY;
    const projects = state.colony?.projects ?? null;
    const share = barnShare(projects, colony.plant);
    const tended = this.#tending.tendersAt(colony.plant) / colony.tendersWanted(this.#balance);
    this.#lot.honeydewFactor = this.#yieldFactor(colony.plant, share, projects);
    // Hours the weather no longer remembers count as fair ones; with the seasons each is still
    // its own, for its air (M4-02b).
    const known = weather ? now - weather.historySlots * MS_PER_HOUR : now;
    const hourly = this.#cold !== null && state.season !== null;
    let from = colony.worldMs ?? now;
    do {
      const hour = Math.floor(from / MS_PER_HOUR);
      const end = Math.min(now, hourly || from >= known ? (hour + 1) * MS_PER_HOUR : known);
      const to = hunt ? hunt.nextChange(prey, colony.plant, from, end) : end;
      const kind = (from >= known ? weather?.kindIn(hour) : null) ?? 'clear';
      this.#loss(colony.plant, from, kind, share, prey, unguardedShare(projects));
      this.#winter(colony, hour, kind, state, events);
      colony.advance(to, tended, this.#balance, this.#lot);
      this.#dieOut(colony, events);
      from = to;
    } while (from < now);
  }

  /** The last aphids died in the cold, leaving their eggs (M4-02b). */
  #dieOut(colony: AphidColony, events: EventSink): void {
    if (!this.#cold || !colony.dieOut(this.#cold.lastBelow)) return;
    events.emit({ type: 'AphidEggsLaid', plant: colony.plant, eggs: Math.round(colony.eggs) });
  }

  /** How many times the honeydew its species, its barn and the milking give from `plant`. */
  #yieldFactor(plant: number, share: number, projects: ColonyProjects | null): number {
    const barn = honeydewUnderBarn(share, projects?.level('aphidBarn') ?? 0);
    const species = this.#balance.honeydewBySpecies?.[plant] ?? 1;
    return barn * species * milkingFactor(projects);
  }

  /**
   * What rain washes off and a ladybird larva eats from `from` on (M3-02b, MS-08); `unguarded`:
   * the share of its eating the aphids' guards leave (M5-04).
   */
  #loss(
    plant: number,
    from: number,
    kind: WeatherKind,
    share: number,
    prey: readonly PreyVisit[],
    unguarded: number,
  ) {
    const lot = this.#lot;
    lot.lossPerMs = kind === 'rain' ? this.#washPerMs * rainUnderBarn(share) : 0;
    if (this.#hunt) lot.lossPerMs += this.#hunt.rateAt(prey, plant, from) * unguarded;
  }

  /**
   * The cold of garden hour `hour` (M4-02b): how much the aphids grow and lay eggs in it, and
   * whether their eggs hatch at its start. Before the seasons, always summer.
   */
  #winter(
    colony: AphidColony,
    hour: number,
    kind: WeatherKind,
    state: SimState,
    events: EventSink,
  ) {
    const cold = this.#cold;
    const season = state.season;
    const lot = this.#lot;
    lot.growth = 1;
    lot.layPerMs = 0;
    if (!cold || !season) return;
    const middle = (hour + 0.5) * MS_PER_HOUR;
    const airC = season.airAt(middle, kind);
    const yearDay = season.yearDay(middle);
    if (colony.eggs > 0 && cold.hatches(airC, yearDay)) {
      const count = colony.hatch(cold.hatchShare, cold.leastHatched);
      events.emit({ type: 'AphidsHatched', plant: colony.plant, count: Math.round(count) });
    }
    cold.fill(lot, airC, yearDay);
  }
}
