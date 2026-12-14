import type { EpochMs } from '../core/units';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * The player's calendar (port, docs/ARCHITECTURE.md "Idő"): the local time of day and day of
 * the year at a moment. The domain does not know the time zone; the browser does.
 */
export interface Calendar {
  /** Minutes since local midnight, with the fraction, as the player's clock shows. */
  minuteOfDay(at: EpochMs): number;
  /** How far the clock runs ahead of standard time (daylight saving, minutes), else 0. */
  daylightSavingMin(at: EpochMs): number;
  /** Day of the year, 0 for 1 January (local). */
  dayOfYear(at: EpochMs): number;
}

/**
 * A calendar at a fixed offset from UTC, without daylight saving: tests, the measurement scene
 * and the game without a browser. Pure arithmetic on the epoch.
 */
export class FixedOffsetCalendar implements Calendar {
  readonly #offsetMs: number;

  constructor(offsetMin = 0) {
    this.#offsetMs = offsetMin * MS_PER_MINUTE;
  }

  minuteOfDay(at: EpochMs): number {
    return localMinuteOfDay(at + this.#offsetMs);
  }

  daylightSavingMin(): number {
    return 0;
  }

  dayOfYear(at: EpochMs): number {
    return localDayOfYear(at + this.#offsetMs);
  }
}

/** Minutes since midnight of a local time (epoch ms shifted by the zone's offset). */
export function localMinuteOfDay(localMs: number): number {
  return (((localMs % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_MINUTE;
}

/** Day of the year (0 for 1 January) of a local time (epoch ms shifted by the zone's offset). */
export function localDayOfYear(localMs: number): number {
  const days = Math.floor(localMs / MS_PER_DAY);
  return days - daysFromCivil(civilYear(days), 1, 1);
}

/** The civil year of a day counted from 1970-01-01 (Howard Hinnant's algorithm). */
function civilYear(days: number): number {
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1_460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  // `doy` counts from 1 March: January and February belong to the next year.
  return yoe + era * 400 + (mp >= 10 ? 1 : 0);
}

/** Days from 1970-01-01 to a civil date (Howard Hinnant's algorithm). */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = month > 2 ? month - 3 : month + 9;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146_097 + doe - 719_468;
}
