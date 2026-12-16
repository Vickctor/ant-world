import type { CommandHandlers } from '../sim/CommandHandler';
import type { NoteOccasions } from './NoteOccasions';
import { isNoteOption, OCCASION_OF_OPTION } from './NoteOption';

/**
 * The player's alarm (MS-11): everyone home for `alarmMs` at most, until it is called off.
 *
 * The answer to a decision note (M2-06b, ADR-0039): it sets the option's shift going, until
 * its occasion is over and at the latest `maxShiftMs` later (garden time); an answer about
 * rain ends when that rain begins. Refused when the occasion no longer holds (the note was
 * answered late), or the same shift runs already.
 */
export function noteCommandHandlers(
  occasions: NoteOccasions,
  maxShiftMs: number,
  alarmMs: number,
): Pick<CommandHandlers, 'ChooseNote' | 'SetAlarm'> {
  return {
    ChooseNote: {
      validate(state, command) {
        if (!isNoteOption(command.option)) return 'invalid-value';
        if (!state.temporary || !state.shares) return 'no-change';
        if (state.temporary.shift?.option === command.option) return 'no-change';
        return occasions.holds(state, OCCASION_OF_OPTION[command.option]) ? null : 'no-occasion';
      },
      apply(state, command) {
        const now = state.clock.worldMs;
        let until = now + maxShiftMs;
        if (OCCASION_OF_OPTION[command.option] === 'rain') {
          until = Math.min(until, occasions.rainStart(state) ?? until);
        }
        state.temporary?.start(command.option, now, until);
      },
    },
    SetAlarm: {
      validate({ temporary }, { on }) {
        if (typeof on !== 'boolean') return 'invalid-value';
        return temporary && (temporary.alarmUntil !== null) !== on ? null : 'no-change';
      },
      apply({ temporary, clock }, { on }) {
        temporary?.alarm(on ? clock.worldMs + alarmMs : null);
      },
    },
  };
}

/** Where there is no colony to shift (the measurement scene): every answer is refused. */
export const NO_NOTE_HANDLERS: Pick<CommandHandlers, 'ChooseNote' | 'SetAlarm'> = {
  ChooseNote: { validate: () => 'no-change', apply: () => {} },
  SetAlarm: { validate: () => 'no-change', apply: () => {} },
};
