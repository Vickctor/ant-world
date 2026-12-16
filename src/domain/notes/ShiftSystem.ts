import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { NoteOccasions } from './NoteOccasions';
import { OCCASION_OF_OPTION } from './NoteOption';
import type { SavedShift } from './TemporaryDirectives';

/**
 * Ends a decision note's shift (M2-06b, ADR-0039) once its occasion is over: its rain has
 * begun, the protein meter or the nest's cleanliness is back, the colony has no worker left;
 * at the latest at `untilMs`. A rule, so it runs live (every second) and in every step of a
 * catch-up alike; the directives then are the player's own again. The player's alarm ends here
 * too, when nobody called it off in time (MS-11).
 */
export class ShiftSystem implements SimSystem {
  readonly id = 'shift';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #occasions: NoteOccasions;

  constructor(occasions: NoteOccasions) {
    this.#occasions = occasions;
  }

  update(context: SystemContext): void {
    const temporary = context.state.temporary;
    const alarmUntil = temporary?.alarmUntil ?? null;
    if (temporary && alarmUntil !== null && context.state.clock.worldMs >= alarmUntil) {
      temporary.alarm(null);
      context.events.emit({ type: 'AlarmOver' });
    }
    const shift = temporary?.shift;
    if (temporary && shift && this.over(context.state, shift)) temporary.end();
  }

  /** Whether `shift` is over. */
  over(state: SimState, shift: SavedShift): boolean {
    if (state.clock.worldMs >= shift.untilMs) return true;
    const occasion = OCCASION_OF_OPTION[shift.option];
    if (occasion === 'rain') {
      const colony = state.colony;
      return this.#occasions.raining(state) || !colony || colony.population.countBy('worker') === 0;
    }
    return !this.#occasions.holds(state, occasion);
  }
}
