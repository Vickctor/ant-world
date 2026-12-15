import type { CommandHandlers } from '../sim/CommandHandler';
import { isShareTable } from './WorkShares';

/** Handler of the player's work split (M1-08, ADR-0026); it ends a running shift (M2-06b). */
export const WORK_SHARE_COMMAND_HANDLERS = {
  SetWorkShares: {
    validate(state, command) {
      if (!isShareTable(command.shares)) return 'invalid-value';
      if (!state.shares) return 'no-change';
      return state.shares.equals(command.shares) ? 'no-change' : null;
    },
    apply(state, command) {
      state.shares?.set(command.shares);
      // The player's own split takes over from a decision note's shift (M2-06b).
      state.temporary?.end();
    },
  },
} satisfies Pick<CommandHandlers, 'SetWorkShares'>;
