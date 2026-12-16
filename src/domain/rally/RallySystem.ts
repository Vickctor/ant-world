import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { RallyCall, RallyEndReason } from './RallyCall';

/**
 * Ends the player's rally (MS-05, ADR-0063): when its food is gone, its time is up, rain or the
 * midday rest keeps the ants in, or none of them is left. Its ants then go home with what they
 * carry. Runs before the work, which reads it.
 */
export class RallySystem implements SimSystem {
  readonly id = 'rally';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #sheltered: (state: SimState) => boolean;

  /** `sheltered`: whether the weather, the day or a note keeps the ants in now. */
  constructor(sheltered: (state: SimState) => boolean) {
    this.#sheltered = sheltered;
  }

  update({ state, events }: SystemContext): void {
    const rally = state.rally;
    if (!rally) return;
    rally.sheltering = this.#sheltered(state);
    if (!rally.active) return;
    const population = state.colony?.population;
    rally.keep((id) => (population?.byId(id) ?? null) !== null);
    const reason = this.#over(state, rally);
    if (!reason) return;
    events.emit({ type: 'RallyEnded', reason, loads: rally.loads });
    rally.end();
  }

  #over(state: SimState, rally: RallyCall): RallyEndReason | null {
    const call = rally.call;
    if (!call) return null;
    if (rally.size === 0) return 'lost';
    if (rally.sheltering) return 'shelter';
    if (call.item !== null) {
      const item = state.food?.byId(call.item) ?? null;
      if (!item || item.eaten || item.spoiled) return 'done';
    }
    return state.clock.worldMs >= call.untilMs ? 'time' : null;
  }
}

/**
 * The player is away (M2-05): the colony does not keep a rally up alone. Stands in for the
 * `RallySystem` in a catch-up.
 */
export const RALLY_AWAY: SimSystem = {
  id: 'rally',
  periodMs: ECONOMY_PERIOD_MS,
  update({ state, events }: SystemContext): void {
    const rally = state.rally;
    if (!rally?.active) return;
    events.emit({ type: 'RallyEnded', reason: 'away', loads: rally.loads });
    rally.end();
  },
};
