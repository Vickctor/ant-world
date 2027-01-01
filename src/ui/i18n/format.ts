import { t } from './t';

const LOCALE = 'hu-HU';

// The UI may import only types from the domain, so the calendar arithmetic is local.
const MS_PER_SECOND = 1_000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const preciseFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const twoDigits = (value: number) => String(value).padStart(2, '0');

/** 12 345 */
export function formatInteger(value: number): string {
  return integerFormat.format(value);
}

/** 12,3 */
export function formatDecimal(value: number): string {
  return decimalFormat.format(value);
}

/**
 * A share of a HUD store meter (M5-02g), with its sign: +12%, +0,4%, or +<0,1% for a crumb.
 * `value` is in percent, to a tenth; from 1% on it is whole, as the meter itself.
 */
export function formatShare(value: number): string {
  if (value <= 0) return t('units.shareCrumb');
  const shown = value < 1 ? decimalFormat.format(value) : integerFormat.format(value);
  return t('units.share', { value: shown });
}

/** 0,42 (sub-millisecond timings) */
export function formatPrecise(value: number): string {
  return preciseFormat.format(value);
}

/** 1,2 ms */
export function formatMs(value: number): string {
  return t('units.milliseconds', { value: formatDecimal(value) });
}

/** A duration as "3 nap 04:12:09" (days only when there are any). */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms));
  const days = Math.floor(total / MS_PER_DAY);
  const hours = Math.floor((total % MS_PER_DAY) / MS_PER_HOUR);
  const minutes = Math.floor((total % MS_PER_HOUR) / MS_PER_MINUTE);
  const seconds = Math.floor((total % MS_PER_MINUTE) / MS_PER_SECOND);
  const clock = `${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
  return days > 0 ? `${t('units.days', { count: formatInteger(days) })} ${clock}` : clock;
}

/** A span of time in its largest unit alone, rounded down: "10 nap", "6 óra", "12 perc". */
export function formatSpan(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / (MS_PER_HOUR / MS_PER_MINUTE));
  const days = Math.floor(hours / (MS_PER_DAY / MS_PER_HOUR));
  if (days > 0) return t('units.days', { count: formatInteger(days) });
  if (hours > 0) return t('units.hours', { count: formatInteger(hours) });
  return t('units.minutes', { count: formatInteger(total) });
}

/**
 * A rough span of time in its two largest units: "1 nap 20 óra", "3 óra 5 perc", "12 perc".
 * Spans of a day or more are rounded to the hour.
 */
export function formatRoughDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const minutesPerHour = MS_PER_HOUR / MS_PER_MINUTE;
  const hoursPerDay = MS_PER_DAY / MS_PER_HOUR;
  const part = (key: 'units.days' | 'units.hours' | 'units.minutes', count: number) =>
    t(key, { count: formatInteger(count) });
  const pair = (
    big: 'units.days' | 'units.hours',
    small: 'units.hours' | 'units.minutes',
    a: number,
    b: number,
  ) => (b > 0 ? `${part(big, a)} ${part(small, b)}` : part(big, a));
  const hoursTotal = Math.round(total / minutesPerHour);
  if (hoursTotal >= hoursPerDay) {
    return pair(
      'units.days',
      'units.hours',
      Math.floor(hoursTotal / hoursPerDay),
      hoursTotal % hoursPerDay,
    );
  }
  if (total >= minutesPerHour) {
    return pair(
      'units.hours',
      'units.minutes',
      Math.floor(total / minutesPerHour),
      total % minutesPerHour,
    );
  }
  return part('units.minutes', total);
}

const clockTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** A moment as "dec. 13. 15:42", in the machine's time zone. */
export function formatClockTime(epochMs: number): string {
  return clockTimeFormat.format(epochMs);
}

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

/** A day as "2026. december 15.", in the machine's time zone. */
export function formatDate(epochMs: number): string {
  return dateFormat.format(epochMs);
}

const hourFormat = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** A moment as "15:00", in the machine's time zone. */
export function formatHour(epochMs: number): string {
  return hourFormat.format(epochMs);
}

const dayFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' });

/**
 * When a save was written, from the player's day (M2-04): "ma 14:02", "tegnap 08:11",
 * "dec. 12., 18:40"; in the machine's time zone.
 */
export function formatSavedAt(epochMs: number | null, nowMs: number = Date.now()): string {
  if (epochMs === null) return t('saves.when.unknown');
  const time = formatHour(epochMs);
  const days = Math.round((startOfDay(nowMs) - startOfDay(epochMs)) / MS_PER_DAY);
  if (days === 0) return t('saves.when.today', { time });
  if (days === 1) return t('saves.when.yesterday', { time });
  return t('saves.when.other', { date: dayFormat.format(epochMs), time });
}

/**
 * The day `epochMs` falls on, counted from the day of `fromMs` as the first (M2-07: the
 * journal's day a stamp came on), by the calendar in the machine's time zone.
 */
export function dayCount(fromMs: number, epochMs: number): number {
  return Math.max(1, Math.round((startOfDay(epochMs) - startOfDay(fromMs)) / MS_PER_DAY) + 1);
}

function startOfDay(epochMs: number): number {
  const date = new Date(epochMs);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** A time of day in minutes since midnight as "05:42". */
export function formatMinuteOfDay(minute: number): string {
  const whole = Math.floor(minute);
  const hours = Math.floor(whole / 60) % 24;
  return `${String(hours).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

/** A 32-bit hash as 8 hex digits. */
export function formatHash(value: number): string {
  return (value >>> 0).toString(16).padStart(8, '0');
}
