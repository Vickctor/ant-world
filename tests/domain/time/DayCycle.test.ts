import { DAY_BALANCE } from '@content/balance/day';
import { StateHasher } from '@domain/core/StateHasher';
import { epochMs } from '@domain/core/units';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import {
  DayCycle,
  halfDayMin,
  solarDeclinationDeg,
  sunAzimuthDeg,
  sunElevationDeg,
} from '@domain/time/DayCycle';
import { describe, expect, it } from 'vitest';
import { StillCalendar } from '../../support/fakePlatform';

const LAT = DAY_BALANCE.latitudeDeg;
const UTC = new FixedOffsetCalendar();
/** 21 June and 21 December 2027, local midnight in UTC. */
const JUNE = Date.UTC(2027, 5, 21);
const DECEMBER = Date.UTC(2027, 11, 21);
const MS_PER_MINUTE = 60_000;

function at(day: number, minute: number) {
  return epochMs(day + minute * MS_PER_MINUTE);
}

function cycle(follow = true): DayCycle {
  return new DayCycle({ follow, overrideMin: null }, DAY_BALANCE);
}

describe('the sun', () => {
  it('stands as high as it does over Budapest at the solstices and equinoxes', () => {
    // Noon: 90° − latitude + declination.
    expect(solarDeclinationDeg(171)).toBeCloseTo(23.44, 1);
    expect(solarDeclinationDeg(354)).toBeCloseTo(-23.44, 1);
    expect(Math.abs(solarDeclinationDeg(79))).toBeLessThan(1);
    expect(sunElevationDeg(LAT, 23.44, 720)).toBeCloseTo(65.94, 1);
    expect(sunElevationDeg(LAT, -23.44, 720)).toBeCloseTo(19.06, 1);
    // Due south at noon, east in the morning, west in the evening.
    expect(sunAzimuthDeg(LAT, 23.44, 720)).toBeCloseTo(180, 5);
    expect(sunAzimuthDeg(LAT, 0, 6 * 60)).toBeCloseTo(90, 0);
    expect(sunAzimuthDeg(LAT, 0, 18 * 60)).toBeCloseTo(270, 0);
  });

  it('gives the length of the day: about 16 hours in June, about 8½ in December', () => {
    expect((2 * halfDayMin(LAT, 23.44)) / 60).toBeCloseTo(16.0, 0);
    expect((2 * halfDayMin(LAT, -23.44)) / 60).toBeCloseTo(8.6, 0);
  });
});

describe('DayCycle', () => {
  it('follows the clock: night, dawn, day and dusk', () => {
    const day = cycle();
    const phases: string[] = [];
    for (const minute of [60, 4 * 60 + 15, 12 * 60, 19 * 60 + 55, 23 * 60]) {
      day.update(at(JUNE, minute), UTC, 'clear');
      phases.push(day.phase);
    }
    expect(phases).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
    day.update(at(JUNE, 12 * 60), UTC, 'clear');
    expect(day.sunElevationDeg).toBeCloseTo(66, 0);
    expect(day.nightness).toBe(0);
    expect(day.sunriseMin).toBeCloseTo(4 * 60, -1.5);
    expect(day.sunsetMin).toBeCloseTo(20 * 60, -1.5);
    day.update(at(JUNE, 0), UTC, 'clear');
    expect(day.nightness).toBe(1);
  });

  it('takes daylight saving off the clock: the sun keeps to solar time', () => {
    const summerTime = {
      minuteOfDay: (t: number) => UTC.minuteOfDay(epochMs(t + 60 * MS_PER_MINUTE)),
      daylightSavingMin: () => 60,
      dayOfYear: (t: number) => UTC.dayOfYear(epochMs(t)),
    };
    const local = cycle();
    const solar = cycle();
    local.update(at(JUNE, 12 * 60), summerTime, 'clear');
    solar.update(at(JUNE, 12 * 60), UTC, 'clear');
    expect(local.minuteOfDay).toBe(13 * 60);
    expect(local.sunElevationDeg).toBeCloseTo(solar.sunElevationDeg, 9);
    // Sunrise and sunset come an hour later on the clock.
    expect(local.sunriseMin - solar.sunriseMin).toBeCloseTo(60, 9);
  });

  it('sends fewer out at night, the twilight in between, while the ants follow the day', () => {
    const day = cycle();
    day.update(at(DECEMBER, 0), UTC, 'clear');
    expect(day.outsideShare).toBe(DAY_BALANCE.night.outsideShare);
    expect(day.resting).toBe(true);
    day.update(at(DECEMBER, 12 * 60), UTC, 'clear');
    expect(day.outsideShare).toBe(1);
    expect(day.resting).toBe(false);
    // Dawn: somewhere in between.
    day.update(at(DECEMBER, 7 * 60 + 30), UTC, 'clear');
    expect(day.outsideShare).toBeGreaterThan(DAY_BALANCE.night.outsideShare);
    expect(day.outsideShare).toBeLessThan(1);
    // The setting off: the light still follows the clock, the ants do not.
    const free = cycle(false);
    free.update(at(DECEMBER, 0), UTC, 'clear');
    expect(free.phase).toBe('night');
    expect(free.outsideShare).toBe(1);
    expect(free.resting).toBe(false);
  });

  it('rests at midday in drought and heat, not in fair weather or with the setting off', () => {
    const day = cycle();
    for (const weather of ['drought', 'heat'] as const) {
      day.update(at(JUNE, 13 * 60), UTC, weather);
      expect(day.middayRest).toBe(true);
      expect(day.resting).toBe(true);
      day.update(at(JUNE, 10 * 60), UTC, weather);
      expect(day.middayRest).toBe(false);
      day.update(at(JUNE, 16 * 60 + 30), UTC, weather);
      expect(day.middayRest).toBe(false);
    }
    day.update(at(JUNE, 13 * 60), UTC, 'clear');
    expect(day.middayRest).toBe(false);
    const free = cycle(false);
    free.update(at(JUNE, 13 * 60), UTC, 'heat');
    expect(free.middayRest).toBe(false);
  });

  it('lays dew from before sunrise, fully until 90 minutes after it, then dries it off', () => {
    const day = cycle(false);
    const dewAt = (minute: number, weather: 'clear' | 'rain' | 'drought' | 'heat' = 'clear') => {
      day.update(at(JUNE, minute), UTC, weather);
      return day.dew;
    };
    const sunrise = (() => {
      day.update(at(JUNE, 12 * 60), UTC, 'clear');
      return day.sunriseMin;
    })();
    expect(dewAt(sunrise - 120)).toBe(0);
    expect(dewAt(sunrise - 60)).toBe(1);
    expect(dewAt(sunrise + 60)).toBe(1);
    expect(dewAt(sunrise + 135)).toBeCloseTo(0.5, 6);
    expect(dewAt(sunrise + 190)).toBe(0);
    expect(dewAt(12 * 60)).toBe(0);
    // Not in rain; less after a dry or hot night (M5-02d, ADR-0092); the setting does not matter.
    expect(dewAt(sunrise, 'rain')).toBe(0);
    expect(dewAt(sunrise, 'drought')).toBe(0.7);
    expect(dewAt(sunrise, 'heat')).toBe(0.5);
    // Without weather (no garden) there is none.
    day.update(at(JUNE, sunrise), UTC, null);
    expect(day.dew).toBe(0);
  });

  it('holds the time of day the debug panel sets, and saves only the setting and the hold', () => {
    const day = cycle();
    expect(day.setOverride(23 * 60)).toBe(true);
    expect(day.setOverride(23 * 60)).toBe(false);
    day.update(at(JUNE, 12 * 60), UTC, 'clear');
    expect(day.minuteOfDay).toBe(23 * 60);
    expect(day.phase).toBe('night');
    // An hour before midnight, counted back: the same 23:00.
    expect(day.setOverride(-60)).toBe(false);
    expect(day.overrideMin).toBe(23 * 60);
    expect(day.setFollow(false)).toBe(true);
    expect(day.setFollow(false)).toBe(false);
    expect(day.save()).toEqual({ follow: false, overrideMin: 23 * 60 });
    const hash = (d: DayCycle) => new StateHasher().add(d).digest();
    const copy = new DayCycle(day.save(), DAY_BALANCE);
    copy.update(at(DECEMBER, 0), new StillCalendar(5, 5), 'rain');
    expect(hash(copy)).toBe(hash(day));
    day.setOverride(null);
    expect(hash(copy)).not.toBe(hash(day));
    // A new game follows the real time of day.
    expect(new DayCycle(null, DAY_BALANCE).save()).toEqual({ follow: true, overrideMin: null });
  });

  it('takes a hold or a setting at once, without waiting for the next update', () => {
    const day = cycle();
    day.update(at(JUNE, 12 * 60), UTC, 'drought');
    expect(day.middayRest).toBe(true);
    day.setOverride(0);
    expect(day.minuteOfDay).toBe(0);
    expect(day.phase).toBe('night');
    expect(day.outsideShare).toBeCloseTo(DAY_BALANCE.night.outsideShare, 9);
    day.setFollow(false);
    expect(day.outsideShare).toBe(1);
    expect(day.resting).toBe(false);
    // Letting go of the hold goes back to the clock the last update read.
    day.setFollow(true);
    day.setOverride(null);
    expect(day.minuteOfDay).toBe(12 * 60);
    expect(day.middayRest).toBe(true);
  });
});
