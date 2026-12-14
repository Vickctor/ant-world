import { epochMs } from '@domain/core/units';
import { BrowserCalendar } from '@infrastructure/time/BrowserCalendar';
import { describe, expect, it } from 'vitest';

describe('BrowserCalendar', () => {
  it("reads the machine's time zone: the clock, the date and daylight saving", () => {
    const calendar = new BrowserCalendar();
    for (const at of [Date.UTC(2027, 0, 15, 9, 41), Date.UTC(2027, 6, 15, 21, 5)]) {
      const date = new Date(at);
      const winter = -new Date(2027, 0, 1).getTimezoneOffset();
      const summer = -new Date(2027, 6, 1).getTimezoneOffset();
      expect(calendar.minuteOfDay(epochMs(at))).toBeCloseTo(
        date.getHours() * 60 + date.getMinutes(),
        9,
      );
      expect(calendar.dayOfYear(epochMs(at))).toBe(
        Math.round(
          (Date.UTC(2027, date.getMonth(), date.getDate()) - Date.UTC(2027, 0, 1)) / 86_400_000,
        ),
      );
      expect(calendar.daylightSavingMin(epochMs(at))).toBe(
        -date.getTimezoneOffset() - Math.min(winter, summer),
      );
    }
  });
});
