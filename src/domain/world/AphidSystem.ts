import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { AphidBalance, AphidColonies } from './AphidColony';

/** How many ants are tending the aphids on a plant now (the colony's work knows). */
export interface AphidTending {
  tendersAt(plant: number): number;
}

/** Nobody tends: a garden without a colony. */
export const NO_TENDING: AphidTending = { tendersAt: () => 0 };

/**
 * The new aphid colony (M2-08b, ADR-0051): once the upgrade is made, the ants carry
 * `moveAphids` from the first plant to the first empty one, leaving at least `keepAphids`.
 */
export interface AphidSettling {
  readonly plants: number;
  readonly moveAphids: number;
  readonly keepAphids: number;
}

/** No plant to settle: the measurement scene, the tests of the aphids alone. */
export const NO_SETTLING: AphidSettling = { plants: 0, moveAphids: 0, keepAphids: 0 };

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
  readonly #settling: AphidSettling;

  constructor(balance: AphidBalance, tending: AphidTending, settling = NO_SETTLING) {
    this.#balance = balance;
    this.#tending = tending;
    this.#settling = settling;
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
    if (context.state.colony?.projects.done('aphidColony')) this.#settle(aphids, now);
  }

  /**
   * Settles the made colony on the first empty plant, from the first plant's aphids, once that
   * has enough to give; a garden whose plants all have aphids has nothing to settle.
   */
  #settle(aphids: AphidColonies, now: number): void {
    const { plants, moveAphids, keepAphids } = this.#settling;
    let empty = -1;
    for (let plant = 0; plant < plants && empty < 0; plant++) {
      if (!aphids.byPlant(plant)) empty = plant;
    }
    const source = aphids.colonies[0];
    if (empty < 0 || !source) return;
    const moved = Math.min(moveAphids, Math.floor(source.count - keepAphids));
    if (moved < 1) return;
    source.give(moved);
    aphids.settle(empty, moved, now);
  }
}
