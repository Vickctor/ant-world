import { Weather } from '@domain/climate/Weather';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;

describe('Weather', () => {
  it('enters each hour, and says when the weather turns', () => {
    const weather = new Weather(null, 4);
    expect(weather.slot).toBeNull();
    // The first hour sets the weather (the climate system tells nobody: nothing turned).
    expect(weather.enter(10, 'clear', 10 * HOUR)).toBe(true);
    expect(weather.enter(11, 'clear', 11 * HOUR)).toBe(false);
    expect(weather.since).toBe(10 * HOUR);
    expect(weather.enter(12, 'rain', 12 * HOUR)).toBe(true);
    expect(weather).toMatchObject({ slot: 12, kind: 'rain', since: 12 * HOUR });
    expect(() => weather.enter(12, 'clear', 12 * HOUR)).toThrow(RangeError);
  });

  it('remembers its latest hours, and finds a kind among them', () => {
    const weather = new Weather(null, 4);
    const kinds = ['clear', 'rain', 'rain', 'overcast', 'heat', 'rain'] as const;
    for (const [k, kind] of kinds.entries()) weather.enter(20 + k, kind, (20 + k) * HOUR);
    // Hours 22 … 25 are remembered.
    expect([21, 22, 23, 24, 25, 26].map((slot) => weather.kindIn(slot))).toEqual([
      null,
      'rain',
      'overcast',
      'heat',
      'rain',
      null,
    ]);
    expect(weather.firstSlotOf('rain', 0, 30)).toBe(22);
    expect(weather.firstSlotOf('rain', 23, 30)).toBe(25);
    expect(weather.lastSlotOf('rain', 0, 24)).toBe(22);
    expect(weather.firstSlotOf('drought', 0, 30)).toBe(-1);
  });

  it('forgets its history across a gap', () => {
    const weather = new Weather(null, 4);
    weather.enter(5, 'rain', 5 * HOUR);
    weather.enter(9, 'rain', 9 * HOUR);
    expect(weather.kindIn(5)).toBeNull();
    expect(weather.kindIn(9)).toBe('rain');
    expect(weather.save().history).toEqual(['rain']);
  });

  it('holds a forced weather for the whole hour and the next ones, until let go', () => {
    const weather = new Weather(null, 4);
    weather.enter(30, 'clear', 30 * HOUR);
    expect(weather.force('rain', 30 * HOUR + 600_000)).toBe(true);
    expect(weather).toMatchObject({ kind: 'rain', forced: 'rain', since: 30 * HOUR + 600_000 });
    expect(weather.kindIn(30)).toBe('rain');
    expect(weather.enter(31, 'clear', 31 * HOUR)).toBe(false);
    expect(weather.kind).toBe('rain');
    expect(weather.force(null, 31 * HOUR + 1)).toBe(false);
    expect(weather.enter(32, 'clear', 32 * HOUR)).toBe(true);
  });

  it('counts the hours of each kind it has entered, forced ones as forced (not saved)', () => {
    const weather = new Weather(null, 4);
    weather.enter(1, 'clear', HOUR);
    weather.enter(2, 'rain', 2 * HOUR);
    weather.enter(3, 'rain', 3 * HOUR);
    weather.force('heat', 3 * HOUR + 5);
    weather.enter(4, 'clear', 4 * HOUR);
    // A gap breaks the history, not the count.
    weather.enter(9, 'overcast', 9 * HOUR);
    expect(
      ['clear', 'overcast', 'rain', 'drought', 'heat'].map((k) => weather.hoursSeen(k as never)),
    ).toEqual([1, 0, 2, 0, 2]);
    const hash = (w: Weather) => new StateHasher().add(w).digest();
    const back = new Weather(weather.save(), 4);
    expect(back.hoursSeen('rain')).toBe(0);
    expect(hash(back)).toBe(hash(weather));
  });

  it('saves and restores the same weather', () => {
    const weather = new Weather(null, 6);
    const kinds = ['clear', 'overcast', 'rain', 'rain'] as const;
    for (const [k, kind] of kinds.entries()) weather.enter(40 + k, kind, (40 + k) * HOUR);
    weather.force('drought', 43 * HOUR + 5);
    const saved = weather.save();
    expect(saved).toEqual({
      slot: 43,
      kind: 'drought',
      since: 43 * HOUR + 5,
      history: ['clear', 'overcast', 'rain', 'drought'],
      forced: 'drought',
      storm: null,
    });
    const back = new Weather(JSON.parse(JSON.stringify(saved)), 6);
    expect(back.save()).toEqual(saved);
    const hash = (w: Weather) => new StateHasher().add(w).digest();
    expect(hash(back)).toBe(hash(weather));
    // A shorter history keeps the latest hours.
    expect(new Weather(saved, 2).save().history).toEqual(['rain', 'drought']);
  });
});
