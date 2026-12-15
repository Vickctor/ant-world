import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { AphidBalance } from './AphidColony';

/** How many ants are tending the aphids on a plant now (the colony's work knows). */
export interface AphidTending {
  tendersAt(plant: number): number;
}

/** Nobody tends: a garden without a colony. */
export const NO_TENDING: AphidTending = { tendersAt: () => 0 };

/**
 * The garden's aphids (M1-07, ADR-0025): once a second every colony is brought up to the
 * start of the garden's current time slot, tended as far as ants stand by it now. The
 * colony's own closed forms make the result independent of how often this runs, and the
 * slots of where within one the step falls.
 */
export class AphidSystem implements SimSystem {
  readonly id = 'aphids';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #balance: AphidBalance;
  readonly #tending: AphidTending;

  constructor(balance: AphidBalance, tending: AphidTending) {
    this.#balance = balance;
    this.#tending = tending;
  }

  update(context: SystemContext): void {
    const aphids = context.state.aphids;
    if (!aphids) return;
    const slot = this.#balance.slotMs;
    const now = Math.floor(context.state.clock.worldMs / slot) * slot;
    for (const colony of aphids.colonies) {
      const shown = colony.shown;
      const tended = this.#tending.tendersAt(colony.plant) / colony.tendersWanted(this.#balance);
      colony.advance(now, tended, this.#balance);
      if (colony.shown !== shown) aphids.touch();
    }
  }
}
