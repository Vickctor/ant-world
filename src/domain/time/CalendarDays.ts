import { epochMs, MS_PER_DAY, MS_PER_MINUTE } from '../core/units';
import type { Calendar } from './Calendar';

/** The garden's days by the player's calendar: they turn at local midnight. */
export class CalendarDays {
  readonly #calendar: Calendar;

  constructor(calendar: Calendar) {
    this.#calendar = calendar;
  }

  /** Local days since 1 January 1970. */
  dayOf(worldMs: number): number {
    return Math.round((worldMs - this.minuteOfDay(worldMs) * MS_PER_MINUTE) / MS_PER_DAY);
  }

  minuteOfDay(worldMs: number): number {
    return this.#calendar.minuteOfDay(epochMs(worldMs));
  }
}
