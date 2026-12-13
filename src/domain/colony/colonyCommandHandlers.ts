import type { CommandHandlers } from '../sim/CommandHandler';
import { antId, isAntName } from './Ant';

/** Handlers of the colony's commands: renaming an ant, and the debug panel's waste (M1-10). */
export const COLONY_COMMAND_HANDLERS = {
  DebugAddWaste: {
    validate(state, command) {
      if (!Number.isFinite(command.mg) || command.mg <= 0) return 'invalid-value';
      return state.colony ? null : 'no-change';
    },
    apply(state, command) {
      state.colony?.waste.add(command.mg);
    },
  },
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
} satisfies Pick<CommandHandlers, 'RenameAnt' | 'DebugAddWaste'>;
