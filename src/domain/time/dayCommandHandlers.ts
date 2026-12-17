import type { CommandHandlers } from '../sim/CommandHandler';
import { MINUTES_PER_DAY } from './DayCycle';
import { DAYS_PER_YEAR } from './Season';

type DayCommands = 'DebugSetTimeOfDay' | 'DebugSetDate' | 'SetFollowDay';

/**
 * Handlers of the day's commands (M1-12, ADR-0030): the player's setting whether the ants
 * follow the time of day, the debug panel's hold of the time of day and its shift of the date
 * (M4-01). The day itself is worked out again at the next step (`DaySystem`).
 */
export const DAY_COMMAND_HANDLERS: Pick<CommandHandlers, DayCommands> = {
  DebugSetTimeOfDay: {
    validate(state, command) {
      const minute = command.minute;
      if (
        minute !== null &&
        !(Number.isFinite(minute) && minute >= 0 && minute < MINUTES_PER_DAY)
      ) {
        return 'invalid-value';
      }
      if (!state.day) return 'no-change';
      return state.day.overrideMin === minute ? 'no-change' : null;
    },
    apply(state, command) {
      state.day?.setOverride(command.minute);
    },
  },
  DebugSetDate: {
    validate(state, command) {
      const day = command.dayOfYear;
      if (day !== null && !(Number.isInteger(day) && day >= 0 && day < DAYS_PER_YEAR)) {
        return 'invalid-value';
      }
      // Before the first step the garden's clock has no time to shift from.
      if (!state.season || state.clock.worldMs === 0) return 'no-change';
      return day === null && state.season.shiftDays === 0 ? 'no-change' : null;
    },
    apply(state, command) {
      state.season?.setDate(command.dayOfYear, state.clock.worldMs);
    },
  },
  SetFollowDay: {
    validate(state, command) {
      if (typeof command.follow !== 'boolean') return 'invalid-value';
      if (!state.day) return 'no-change';
      return state.day.follow === command.follow ? 'no-change' : null;
    },
    apply(state, command) {
      state.day?.setFollow(command.follow);
    },
  },
};

/** Where there is no garden (the measurement scene): no day to set. */
export const NO_DAY_HANDLERS: Pick<CommandHandlers, DayCommands> = {
  DebugSetTimeOfDay: { validate: () => 'no-change', apply: () => {} },
  DebugSetDate: { validate: () => 'no-change', apply: () => {} },
  SetFollowDay: { validate: () => 'no-change', apply: () => {} },
};
