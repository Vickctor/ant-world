import type { CommandHandlers } from '../sim/CommandHandler';

/** The field journal's commands (M2-07). */
export const PROGRESS_COMMAND_HANDLERS: Pick<CommandHandlers, 'SeeStamps'> = {
  SeeStamps: {
    validate(state) {
      return state.progress && state.progress.unseen > 0 ? null : 'no-change';
    },
    apply(state) {
      state.progress?.see();
    },
  },
};
