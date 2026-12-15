import type { CommandHandlers } from '../sim/CommandHandler';

/** The chronicle's commands (M2-06). */
export const JOURNAL_COMMAND_HANDLERS: Pick<CommandHandlers, 'SeeAbsence'> = {
  SeeAbsence: {
    validate(state) {
      const last = state.chronicle.lastAbsence;
      return last && !last.seen ? null : 'no-change';
    },
    apply(state) {
      state.chronicle.seeAbsence();
    },
  },
};
