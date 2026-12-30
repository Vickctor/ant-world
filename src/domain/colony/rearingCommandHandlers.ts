import type { CommandHandlers } from '../sim/CommandHandler';
import { isEscort, isLayingPace, isRearingDirection } from './Rearing';

/**
 * The player's direction for the young (M8-01, ADR-0110): how much the queen should lay, and
 * whether soldiers are raised, which the colony must have learnt first (its upgrade); and for
 * the queen (M8-21): whether she eats first in need, and her escort.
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
  SetQueenFirst: {
    validate({ colony }, { on }) {
      if (typeof on !== 'boolean') return 'invalid-value';
      if (!colony) return 'not-found';
      return colony.rearing.queenFirst === on ? 'no-change' : null;
    },
    apply(state, { on }) {
      state.colony?.rearing.setQueenFirst(on);
    },
  },
  SetQueenEscort: {
    validate({ colony }, { nurses }) {
      if (!isEscort(nurses)) return 'invalid-value';
      if (!colony) return 'not-found';
      return colony.rearing.escort === nurses ? 'no-change' : null;
    },
    apply(state, { nurses }) {
      state.colony?.rearing.setEscort(nurses);
    },
  },
} satisfies Pick<
  CommandHandlers,
  'SetLayingPace' | 'SetSoldierRearing' | 'SetQueenFirst' | 'SetQueenEscort'
>;
