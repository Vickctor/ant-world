import type { CommandHandlers } from '../sim/CommandHandler';
import { isGamePhase } from './GamePhase';
import { isValidBioScaleOverride, isValidWorldScaleOverride } from './TimeController';

/** Handlers of the time-related (debug) commands. */
export const TIME_COMMAND_HANDLERS = {
  DebugSetBioScale: {
    validate(state, command) {
      if (command.scale !== null && !isValidBioScaleOverride(command.scale)) {
        return 'invalid-value';
      }
      return command.scale === state.time.bioScaleOverride ? 'no-change' : null;
    },
    apply(state, command) {
      state.time.setBioScaleOverride(command.scale);
    },
  },
  DebugSetWorldScale: {
    validate(state, command) {
      if (
        command.scale !== null &&
        !(typeof command.scale === 'number' && isValidWorldScaleOverride(command.scale))
      ) {
        return 'invalid-value';
      }
      return command.scale === state.time.worldScaleOverride ? 'no-change' : null;
    },
    apply(state, command) {
      state.time.setWorldScaleOverride(command.scale);
    },
  },
  DebugSetPhase: {
    validate(state, command) {
      if (!isGamePhase(command.phase)) {
        return 'invalid-value';
      }
      return command.phase === state.time.phase ? 'no-change' : null;
    },
    apply(state, command, events) {
      const from = state.time.setPhase(command.phase);
      events.emit({ type: 'PhaseChanged', from, to: command.phase });
    },
  },
} satisfies Pick<CommandHandlers, 'DebugSetBioScale' | 'DebugSetWorldScale' | 'DebugSetPhase'>;
