import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { LentWorkers } from './LentWorkers';
import { creditLeader } from './leader';
import type { Squad, SquadOrder } from './Squad';
import type { SquadEndReason } from './Squads';

/**
 * Ends the player's squads (MS-05b, ADR-0064) whose food is gone or who have no ant left; the
 * ants then go home with what they carry. The others stay together, in rain, at night and
 * while the player is away too; only the workers borrowed for a hunt go back to their work once
 * it is over (M8-15). Runs before the work, which reads them.
 */
export class SquadSystem implements SimSystem {
  readonly id = 'squads';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #lent = new LentWorkers();

  update(context: SystemContext): void {
    const { state, events, bioMs } = context;
    const squads = state.squads;
    if (!squads || (squads.list.length === 0 && squads.resting === 0)) return;
    const population = state.colony?.population;
    squads.keep((id) => (population?.byId(id) ?? null) !== null);
    squads.heal(state.clock.worldMs);
    const night = state.day?.nightRest ?? false;
    for (let k = squads.list.length - 1; k >= 0; k--) {
      const squad = squads.list[k];
      if (!squad) continue;
      if (!night) squad.nightOver();
      const reason = over(state, squad);
      if (!reason) {
        this.#giveBack(context, squad);
        continue;
      }
      if (reason === 'done') creditLeader(state.colony, squad, bioMs);
      events.emit({ type: 'SquadEnded', slot: squad.slot, reason, loads: squad.loads });
      squads.end(squad);
    }
  }

  /** A squad with nothing to hunt or fetch keeps its borrowed workers only for a while. */
  #giveBack({ state, events, dtSim }: SystemContext, squad: Squad): void {
    const { squads } = state;
    if (!squads || squad.order.prey !== null || squad.order.item !== null) return;
    const lent = this.#lent.now(state);
    if (lent === 0) return;
    squad.waitedMs += dtSim;
    if (squad.waitedMs < DIRECTIVES_BALANCE.squads.lentMs) return;
    if (lent < squad.size) {
      squads.giveBack(squad, lent);
      return;
    }
    const { slot, loads } = squad;
    events.emit({ type: 'SquadEnded', slot, reason: 'backToWork', loads });
    squads.end(squad);
  }
}

function over(state: SimState, squad: Squad): SquadEndReason | null {
  if (squad.size === 0) return 'lost';
  return foodGone(state, squad.order) ? 'done' : null;
}

function foodGone(state: SimState, { item }: SquadOrder): boolean {
  if (item === null) return false;
  const food = state.food?.byId(item) ?? null;
  return !food || food.eaten || food.spoiled;
}
