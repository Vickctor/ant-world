import type { CommandHandlers } from '../sim/CommandHandler';
import { gateOpen, isUpgradeId, upgradeCost } from './Upgrade';

/**
 * The player starts an upgrade (M2-08, ADR-0049): once its stamp is earned, while no other is
 * under way, and only one not made yet. The colony then makes it from its surplus.
 */
export const PROJECT_COMMAND_HANDLERS = {
  StartProject: {
    validate(state, command) {
      const colony = state.colony;
      if (!colony) return 'not-found';
      if (!isUpgradeId(command.upgrade)) return 'invalid-value';
      const projects = colony.projects;
      if (projects.done(command.upgrade) || projects.building === command.upgrade)
        return 'no-change';
      if (projects.building !== null) return 'busy';
      const facts = {
        stamps: state.progress,
        rainSealed: state.temporary?.seal.rainSealed ?? false,
      };
      return gateOpen(upgradeCost(command.upgrade).gate, facts) ? null : 'locked';
    },
    apply(state, command, events) {
      state.colony?.projects.start(command.upgrade);
      events.emit({ type: 'UpgradeStarted', upgrade: command.upgrade });
    },
  },
} satisfies Pick<CommandHandlers, 'StartProject'>;
