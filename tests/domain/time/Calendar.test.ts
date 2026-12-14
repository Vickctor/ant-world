import { epochMs } from '@domain/core/units';
import { FixedOffsetCalendar, localDayOfYear } from '@domain/time/Calendar';
import { describe, expect, it } from 'vitest';

const MS_PER_HOUR = 3_600_000;

describe('FixedOffsetCalendar', () => {
  it('gives the local time of day at its offset', () => {
    const at = epochMs(Date.UTC(2027, 5, 21, 10, 30));
    expect(new FixedOffsetCalendar().minuteOfDay(at)).toBe(630);
    expect(new FixedOffsetCalendar(60).minuteOfDay(at)).toBe(690);
    // Across midnight both ways.
    expect(new FixedOffsetCalendar(14 * 60).minuteOfDay(at)).toBe(30);
    expect(new FixedOffsetCalendar(-11 * 60).minuteOfDay(at)).toBe(1_410);
    expect(new FixedOffsetCalendar().daylightSavingMin()).toBe(0);
  });

  it('counts the days of the year from 1 January, leap years too', () => {
    const calendar = new FixedOffsetCalendar();
    expect(calendar.dayOfYear(epochMs(Date.UTC(2027, 0, 1, 12)))).toBe(0);
    expect(calendar.dayOfYear(epochMs(Date.UTC(2027, 2, 1, 12)))).toBe(59);
    expect(calendar.dayOfYear(epochMs(Date.UTC(2028, 2, 1, 12)))).toBe(60);
    expect(calendar.dayOfYear(epochMs(Date.UTC(2027, 11, 31, 23)))).toBe(364);
    expect(calendar.dayOfYear(epochMs(Date.UTC(1969, 11, 31, 12)))).toBe(364);
    // The offset moves the date as well as the clock.
    const lateNewYearsEve = epochMs(Date.UTC(2026, 11, 31, 23));
    expect(new FixedOffsetCalendar(60).dayOfYear(lateNewYearsEve)).toBe(0);
  });

  it('agrees with the civil calendar every day for a century', () => {
    for (let t = Date.UTC(1990, 0, 1, 12); t < Date.UTC(2090, 0, 1); t += 24 * MS_PER_HOUR) {
      const date = new Date(t);
      const expected = (t - Date.UTC(date.getUTCFullYear(), 0, 1, 12)) / (24 * MS_PER_HOUR);
      if (localDayOfYear(t) !== expected) throw new Error(`wrong at ${date.toISOString()}`);
    }
  });
});
