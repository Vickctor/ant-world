import { SEASON_BALANCE } from '@content/balance/seasons';
import {
  airTemperatureC,
  monthDayOf,
  seasonOf,
  seasonPartOf,
  yearDayOf,
} from '@domain/time/Season';
import { describe, expect, it } from 'vitest';

const B = SEASON_BALANCE;

describe('the seasons (M4-01)', () => {
  it('are the meteorological ones: spring from March, summer from June, autumn, winter', () => {
    expect(seasonOf(yearDayOf(2, 28), B)).toBe('winter');
    expect(seasonOf(yearDayOf(3, 1), B)).toBe('spring');
    expect(seasonOf(yearDayOf(5, 31), B)).toBe('spring');
    expect(seasonOf(yearDayOf(6, 1), B)).toBe('summer');
    expect(seasonOf(yearDayOf(9, 1), B)).toBe('autumn');
    expect(seasonOf(yearDayOf(12, 1), B)).toBe('winter');
    expect(seasonOf(yearDayOf(1, 1), B)).toBe('winter');
    // Past the year's end it wraps.
    expect(seasonOf(365 + yearDayOf(7, 1), B)).toBe('summer');
  });

  it('split into thirds: early, mid and late', () => {
    expect(seasonPartOf(yearDayOf(6, 3), B)).toBe('early');
    expect(seasonPartOf(yearDayOf(7, 15), B)).toBe('mid');
    expect(seasonPartOf(yearDayOf(8, 25), B)).toBe('late');
    expect(seasonPartOf(yearDayOf(12, 5), B)).toBe('early');
    expect(seasonPartOf(yearDayOf(1, 15), B)).toBe('mid');
    expect(seasonPartOf(yearDayOf(2, 20), B)).toBe('late');
  });

  it('give the date of a day of the year, and back', () => {
    expect(monthDayOf(0)).toEqual({ month: 1, day: 1 });
    expect(monthDayOf(151)).toEqual({ month: 6, day: 1 });
    expect(monthDayOf(364.9)).toEqual({ month: 12, day: 31 });
    for (let day = 0; day < 365; day++) {
      const date = monthDayOf(day);
      expect(yearDayOf(date.month, date.day)).toBe(day);
    }
    // A leap day counts as the next day.
    expect(yearDayOf(2, 29)).toBe(yearDayOf(3, 1));
  });
});

describe('the air by the ground (M4-01)', () => {
  const noon = (month: number, day: number, weather: Parameters<typeof airTemperatureC>[2]) =>
    airTemperatureC(yearDayOf(month, day), 720, weather, B);

  it('is about −0.5 °C in January and 22.5 °C in July on average', () => {
    let january = 0;
    let july = 0;
    for (let minute = 0; minute < 1_440; minute += 10) {
      january += airTemperatureC(yearDayOf(1, 15), minute, 'clear', B) / 144;
      july += airTemperatureC(yearDayOf(7, 20), minute, 'clear', B) / 144;
    }
    expect(january).toBeCloseTo(-0.4, 0);
    expect(july).toBeCloseTo(22.5, 0);
  });

  it('is warmest in the afternoon and coldest before dawn, more so in summer', () => {
    const day = yearDayOf(7, 20);
    const afternoon = airTemperatureC(day, 900, 'clear', B);
    const dawn = airTemperatureC(day, 180, 'clear', B);
    expect(afternoon - dawn).toBeCloseTo(11, 0);
    const winter = yearDayOf(1, 15);
    const winterRange =
      airTemperatureC(winter, 900, 'clear', B) - airTemperatureC(winter, 180, 'clear', B);
    expect(winterRange).toBeCloseTo(6, 0);
  });

  it('follows the weather: cooler under cloud and rain, hot in a heat wave, frozen in snow', () => {
    expect(noon(7, 1, 'overcast')).toBeLessThan(noon(7, 1, 'clear'));
    expect(noon(7, 1, 'rain')).toBeLessThan(noon(7, 1, 'overcast'));
    expect(noon(7, 1, 'heat')).toBeGreaterThan(noon(7, 1, 'clear') + 5);
    expect(noon(1, 15, 'snow')).toBeLessThanOrEqual(B.air.snowMaxC);
    expect(noon(7, 1, null)).toBe(noon(7, 1, 'clear'));
  });
});
