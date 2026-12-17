import { SEASON_BALANCE } from '@content/balance/seasons';
import { StateHasher } from '@domain/core/StateHasher';
import { epochMs } from '@domain/core/units';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { yearDayOf } from '@domain/time/Season';
import { type CalendarSetup, SeasonClock } from '@domain/time/SeasonClock';
import { describe, expect, it } from 'vitest';
import { StillCalendar } from '../../support/fakePlatform';

const DAY = 86_400_000;
const ORIGIN = 1_800_000_000_000;
const GARDEN: CalendarSetup = { mode: 'garden', originMs: ORIGIN };
const UTC = new FixedOffsetCalendar();

const garden = () => new SeasonClock(UTC, GARDEN, null, SEASON_BALANCE);

describe('SeasonClock (M4-01)', () => {
  it('starts a garden year on 1 June, and a season lasts ten days of wall time', () => {
    const clock = garden();
    expect(clock.dayOfYear(epochMs(ORIGIN))).toBe(yearDayOf(6, 1));
    expect(clock.seasonAt(ORIGIN)).toBe('summer');
    expect(clock.seasonAt(ORIGIN + 9.9 * DAY)).toBe('summer');
    expect(clock.seasonAt(ORIGIN + 10.2 * DAY)).toBe('autumn');
    expect(clock.seasonAt(ORIGIN + 20.2 * DAY)).toBe('winter');
    expect(clock.seasonAt(ORIGIN + 30.2 * DAY)).toBe('spring');
    // A year in forty days, and it goes round.
    expect(clock.yearDay(ORIGIN + 40 * DAY)).toBeCloseTo(yearDayOf(6, 1), 6);
  });

  it('keeps the player’s clock for the time of day', () => {
    const clock = new SeasonClock(new FixedOffsetCalendar(60), GARDEN, null, SEASON_BALANCE);
    const at = epochMs(ORIGIN + 3 * DAY + 1_000);
    expect(clock.minuteOfDay(at)).toBe(new FixedOffsetCalendar(60).minuteOfDay(at));
    expect(clock.daylightSavingMin(at)).toBe(0);
  });

  it('follows the player’s date on the real calendar', () => {
    const real = new SeasonClock(UTC, { mode: 'real', originMs: 0 }, null, SEASON_BALANCE);
    const at = Date.UTC(2027, 0, 15, 12);
    expect(real.dayOfYear(epochMs(at))).toBe(14);
    expect(real.seasonAt(at)).toBe('winter');
    // The tests' still calendar keeps the garden in June, as before the seasons.
    const still = new SeasonClock(
      new StillCalendar(630, 166),
      { mode: 'real', originMs: 0 },
      null,
      SEASON_BALANCE,
    );
    expect(still.seasonAt(at)).toBe('summer');
  });

  it('shifts the date for the debug panel, runs on from there, and takes it back', () => {
    const clock = garden();
    const at = ORIGIN + 2.5 * DAY;
    expect(clock.setDate(yearDayOf(1, 15), at)).toBe(true);
    expect(clock.dayOfYear(epochMs(at))).toBe(yearDayOf(1, 15));
    expect(clock.seasonAt(at)).toBe('winter');
    expect(clock.shiftDays).toBeGreaterThan(0);
    expect(clock.shiftDays).toBeLessThan(365);
    // The garden year runs on.
    expect(clock.yearDay(at + DAY)).toBeCloseTo(clock.yearDay(at) + 365 / 40, 6);
    expect(clock.setDate(null, at)).toBe(true);
    expect(clock.shiftDays).toBe(0);
    expect(clock.setDate(null, at)).toBe(false);
  });

  it('saves its shift, and a clock from the save tells the same date and hash', () => {
    const clock = garden();
    clock.setDate(yearDayOf(10, 1), ORIGIN);
    const copy = new SeasonClock(UTC, GARDEN, clock.save(), SEASON_BALANCE);
    expect(copy.yearDay(ORIGIN + 5 * DAY)).toBe(clock.yearDay(ORIGIN + 5 * DAY));
    expect(new StateHasher().add(copy).digest()).toBe(new StateHasher().add(clock).digest());
  });
});
