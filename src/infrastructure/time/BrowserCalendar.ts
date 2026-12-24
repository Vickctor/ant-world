import type { EpochMs } from '@domain/core/units';
import { MS_PER_HOUR, MS_PER_MINUTE } from '@domain/core/units';
import { type Calendar, localDayOfYear, localMinuteOfDay } from '@domain/time/Calendar';

const JANUARY = 0;
const JULY = 6;

/**
 * The player's calendar from the browser's time zone (M1-12). The zone's offset is looked up
 * once an hour of garden time, in one reused `Date`: the day system asks every second, and
 * allocates nothing for it.
 */
export class BrowserCalendar implements Calendar {
  readonly #date = new Date(0);
  #hour = Number.NaN;
  #offsetMin = 0;
  #savingMin = 0;
  #year = Number.NaN;
  #standardMin = 0;

  minuteOfDay(at: EpochMs): number {
    this.#lookUp(at);
    return localMinuteOfDay(at + this.#offsetMin * MS_PER_MINUTE);
  }

  daylightSavingMin(at: EpochMs): number {
    this.#lookUp(at);
    return this.#savingMin;
  }

  dayOfYear(at: EpochMs): number {
    this.#lookUp(at);
    return localDayOfYear(at + this.#offsetMin * MS_PER_MINUTE);
  }

  #lookUp(at: EpochMs): void {
    const hour = Math.floor(at / MS_PER_HOUR);
    if (hour === this.#hour) return;
    this.#hour = hour;
    const date = this.#date;
    date.setTime(at);
    const year = date.getFullYear();
    this.#offsetMin = -date.getTimezoneOffset();
    if (year !== this.#year) {
      // Standard time is the zone's smaller offset over the year (summer is ahead of it).
      this.#year = year;
      date.setFullYear(year, JANUARY, 1);
      const winter = -date.getTimezoneOffset();
      date.setFullYear(year, JULY, 1);
      const summer = -date.getTimezoneOffset();
      this.#standardMin = Math.min(winter, summer);
    }
    this.#savingMin = this.#offsetMin - this.#standardMin;
  }
}
