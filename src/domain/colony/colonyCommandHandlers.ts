import type { CommandHandlers } from '../sim/CommandHandler';
import { antId, isAntName } from './Ant';

/** Handlers of the colony's commands. */
export const COLONY_COMMAND_HANDLERS = {
  RenameAnt: {
    validate(state, command) {
      const ant = state.colony?.population.byId(antId(command.antId));
      if (!ant) return 'not-found';
      if (typeof command.name !== 'string' || !isAntName(command.name)) return 'invalid-value';
      return command.name === ant.name ? 'no-change' : null;
    },
    apply(state, command) {
      state.colony?.population.byId(antId(command.antId))?.rename(command.name);
    },
  },
} satisfies Pick<CommandHandlers, 'RenameAnt'>;
