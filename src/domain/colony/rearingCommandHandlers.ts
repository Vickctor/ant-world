import type { CommandHandlers } from '../sim/CommandHandler';
import { isLayingPace } from './Rearing';

/** The player's direction for the young (M8-01a, ADR-0110): how much the queen should lay. */
export const REARING_COMMAND_HANDLERS = {
  SetLayingPace: {
    validate(state, { pace }) {
      if (!isLayingPace(pace)) return 'invalid-value';
      if (!state.colony?.queen) return 'not-found';
      return state.colony.rearing.pace === pace ? 'no-change' : null;
    },
    apply(state, { pace }) {
      state.colony?.rearing.setPace(pace);
    },
  },
} satisfies Pick<CommandHandlers, 'SetLayingPace'>;
