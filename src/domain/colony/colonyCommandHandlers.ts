import type { CommandHandlers } from '../sim/CommandHandler';
import { antId, isAntName } from './Ant';
import { BROOD_STAGES, type BroodStage } from './Brood';

/** Most young the debug panel adds at once. */
const MAX_DEBUG_BROOD = 100;

/**
 * Handlers of the colony's commands: renaming an ant, and the debug panel's waste (M1-10) and
 * brood (M2-01).
 */
export const COLONY_COMMAND_HANDLERS = {
  DebugAddBrood: {
    validate(state, command) {
      const stage = BROOD_STAGES.indexOf(command.stage as BroodStage);
      const { count } = command;
      if (stage < 0 || !Number.isInteger(count) || count < 1 || count > MAX_DEBUG_BROOD) {
        return 'invalid-value';
      }
      const brood = state.colony?.brood;
      if (!brood) return 'no-change';
      return brood.size < brood.capacity ? null : 'no-change';
    },
    apply(state, command) {
      const colony = state.colony;
      // Where the queen lays (M2-02): the nurses carry them on to their stage's chamber.
      colony?.brood.add(
        BROOD_STAGES.indexOf(command.stage),
        command.count,
        state.clock.bioMs,
        colony.queen?.chamber ?? 0,
      );
    },
  },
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
} satisfies Pick<CommandHandlers, 'RenameAnt' | 'DebugAddWaste' | 'DebugAddBrood'>;
