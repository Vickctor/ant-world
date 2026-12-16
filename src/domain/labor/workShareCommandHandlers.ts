import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { isShareKind } from './WorkKind';

/**
 * Handler of the player's work split (M1-08, ADR-0026), in whole workers since MS-01b
 * (ADR-0062); it ends a running shift (M2-06b).
 */
export const WORK_SHARE_COMMAND_HANDLERS = {
  AssignWorkers: {
    validate(state, { kind, count }) {
      if (!isShareKind(kind) || kind === 'reserve') return 'invalid-value';
      if (!Number.isInteger(count) || count < 0) return 'invalid-value';
      if (!state.shares) return 'no-change';
      const crew = state.shares.crewOf(workersOf(state));
      return Math.min(count, crew[kind] + crew.reserve) === crew[kind] ? 'no-change' : null;
    },
    apply(state, { kind, count }) {
      state.shares?.assign(kind, count, workersOf(state));
      // The player's own split takes over from a decision note's shift (M2-06b).
      state.temporary?.end();
    },
  },
} satisfies Pick<CommandHandlers, 'AssignWorkers'>;

function workersOf(state: SimState): number {
  return state.colony?.population.countBy('worker') ?? 0;
}
