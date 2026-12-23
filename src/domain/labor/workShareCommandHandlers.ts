import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { isShareKind } from './WorkKind';

/**
 * Handlers of the player's work split (M1-08, ADR-0026), in whole workers since MS-01b
 * (ADR-0062), which ends a running shift (M2-06b); and whether the tenders may eat aphids
 * (M5-02h, ADR-0102).
 */
export const WORK_SHARE_COMMAND_HANDLERS = {
  AssignWorkers: {
    validate(state, { kind, count }) {
      if (!isShareKind(kind) || kind === 'reserve') return 'invalid-value';
      if (!Number.isInteger(count) || count < 0) return 'invalid-value';
      if (!state.shares) return 'no-change';
      const crew = state.shares.crewOf(workersOf(state));
      const free = Math.max(0, crew.reserve - squadsOf(state));
      return Math.min(count, crew[kind] + free) === crew[kind] ? 'no-change' : null;
    },
    apply(state, { kind, count }) {
      state.shares?.assign(kind, count, workersOf(state), squadsOf(state));
      // The player's own split takes over from a decision note's shift (M2-06b).
      state.temporary?.end();
    },
  },
  SetAphidEating: {
    validate(state, { plant, on }) {
      if (typeof on !== 'boolean') return 'invalid-value';
      if (!state.aphids?.byPlant(plant)) return 'not-found';
      return state.shares && state.shares.eatsAt(plant) !== on ? null : 'no-change';
    },
    apply(state, { plant, on }) {
      state.shares?.setEating(plant, on);
    },
  },
} satisfies Pick<CommandHandlers, 'AssignWorkers' | 'SetAphidEating'>;

/** The ants in the player's squads are not free to work (MS-05b). */
function squadsOf(state: SimState): number {
  return state.squads?.size ?? 0;
}

function workersOf(state: SimState): number {
  return state.colony?.population.countBy('worker') ?? 0;
}
