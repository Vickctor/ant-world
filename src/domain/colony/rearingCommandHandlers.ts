import type { CommandHandlers } from '../sim/CommandHandler';
import { isLayingPace, isRearingDirection } from './Rearing';

/**
 * The player's direction for the young (M8-01, ADR-0110): how much the queen should lay, and
 * whether soldiers are raised, which the colony must have learnt first (its upgrade).
 */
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
  SetSoldierRearing: {
    validate({ colony }, { direction }) {
      if (!isRearingDirection(direction)) return 'invalid-value';
      if (!colony) return 'not-found';
      if (colony.rearing.soldiers === direction) return 'no-change';
      return direction === 'workers' || colony.projects.done('soldierRearing') ? null : 'locked';
    },
    apply(state, { direction }) {
      state.colony?.rearing.setSoldiers(direction);
    },
  },
} satisfies Pick<CommandHandlers, 'SetLayingPace' | 'SetSoldierRearing'>;
