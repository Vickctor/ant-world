import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { AphidBalance, AphidColony, AphidLot } from './AphidColony';
import { barnShare, honeydewUnderBarn, rainUnderBarn } from './aphidBarn';

/** How many ants are tending the aphids on a plant now (the colony's work knows). */
export interface AphidTending {
  tendersAt(plant: number): number;
}

/** Nobody tends: a garden without a colony. */
export const NO_TENDING: AphidTending = { tendersAt: () => 0 };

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
  readonly #lot: AphidLot = { lossPerMs: 0, honeydewFactor: 1 };

  constructor(balance: AphidBalance, tending: AphidTending) {
    if (!(balance.rainWashPerHour >= 0 && balance.rainWashPerHour < 1)) {
      throw new RangeError(`Bad rain loss: ${balance.rainWashPerHour}`);
    }
    this.#balance = balance;
    this.#tending = tending;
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
      this.#advance(colony, now, state);
      if (colony.shown !== shown) aphids.touch();
    }
  }

  /** Brings `colony` up to `now`, hour by hour with each hour's weather. */
  #advance(colony: AphidColony, now: number, state: SimState): void {
    const { weather } = state;
    const share = barnShare(state.colony?.projects ?? null, colony.plant);
    const tended = this.#tending.tendersAt(colony.plant) / colony.tendersWanted(this.#balance);
    const lot = this.#lot;
    lot.honeydewFactor = honeydewUnderBarn(share);
    // Hours the weather no longer remembers count as fair ones.
    const known = weather ? now - weather.historySlots * MS_PER_HOUR : now;
    let from = Math.max(colony.worldMs ?? now, Math.min(known, now));
    lot.lossPerMs = 0;
    if (from > (colony.worldMs ?? now)) colony.advance(from, tended, this.#balance, lot);
    do {
      const hour = Math.floor(from / MS_PER_HOUR);
      const to = Math.min(now, (hour + 1) * MS_PER_HOUR);
      const rain = weather?.kindIn(hour) === 'rain';
      lot.lossPerMs = rain ? this.#washPerMs * rainUnderBarn(share) : 0;
      colony.advance(to, tended, this.#balance, lot);
      from = to;
    } while (from < now);
  }
}
