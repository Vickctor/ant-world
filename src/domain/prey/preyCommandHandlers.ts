import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { isPreyKind } from './PreyBalance';
import { plantsWithAphids } from './PreySystems';
import { NEAR_PREY_PLACE, PREY_IDS_PER_SLOT, type PreyVisits } from './PreyVisits';

/** Debug (MS-08): an insect of the wanted kind comes in at the garden's edge now. */
export function preyCommandHandlers(visits: PreyVisits): Pick<CommandHandlers, 'DebugCallPrey'> {
  return {
    DebugCallPrey: {
      validate(state, { kind }) {
        if (!isPreyKind(kind)) return 'invalid-value';
        if (!state.prey || state.clock.tick === 0 || state.prey.full) return 'no-change';
        return spareId(state, visits) < 0 ? 'no-change' : null;
      },
      apply(state, { kind }) {
        const id = spareId(state, visits);
        const { worldMs } = state.clock;
        const reach = visits.debugReachMm;
        state.prey?.add(visits.call(id, kind, worldMs, plantsWithAphids(state), reach));
      },
    },
  };
}

/**
 * A spare id of the open slot: its own insect takes the first, those round the nest (M8-13), the
 * 20 m forest's (M7-02c2c1) and the spider the last ones.
 */
function spareId(state: SimState, visits: PreyVisits): number {
  const base = visits.slotOf(state.clock.worldMs) * PREY_IDS_PER_SLOT;
  for (let k = 1; k < NEAR_PREY_PLACE; k++) {
    if (!state.prey?.byId(base + k)) return base + k;
  }
  return -1;
}

/** Where there is no garden (the measurement scene): nowhere to come in. */
export const NO_PREY_HANDLERS: Pick<CommandHandlers, 'DebugCallPrey'> = {
  DebugCallPrey: { validate: () => 'no-change', apply: () => {} },
};
