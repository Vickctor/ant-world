import { StateHasher } from '@domain/core/StateHasher';
import { TripStats } from '@domain/labor/TripStats';
import { describe, expect, it } from 'vitest';

/** A trip kind nobody has made. */
const NONE = { meanMs: 0, count: 0 };

describe('TripStats', () => {
  it('knows no trip time before the first trip, then settles on the measured ones', () => {
    const stats = new TripStats(0.2);
    expect(stats.meanTripMs('haul')).toBeNull();
    stats.record('haul', 60_000);
    // The first trip is the whole average.
    expect(stats.meanTripMs('haul')).toBe(60_000);
    stats.record('haul', 120_000);
    // The second counts half…
    expect(stats.meanTripMs('haul')).toBe(90_000);
    for (let i = 0; i < 100; i++) stats.record('haul', 100_000);
    // …and long after, the newest trips win.
    expect(stats.meanTripMs('haul')).toBeCloseTo(100_000, 3);
    expect(stats.trips('haul')).toBe(102);
  });

  it('weighs a single odd trip by the weight once it has seen enough', () => {
    const stats = new TripStats(0.2, {
      haul: { meanMs: 100_000, count: 50 },
      tendAphids: NONE,
      cleanNest: NONE,
      dig: NONE,
      build: NONE,
    });
    stats.record('haul', 200_000);
    expect(stats.meanTripMs('haul')).toBeCloseTo(120_000, 6);
  });

  it('saves what it loads, and hashes the averages', () => {
    const saved = {
      haul: { meanMs: 81_234.5, count: 17 },
      tendAphids: NONE,
      cleanNest: NONE,
      dig: NONE,
      build: NONE,
    };
    const stats = new TripStats(0.2, saved);
    expect(stats.save()).toEqual(saved);
    const hash = new StateHasher().add(stats).digest();
    stats.record('haul', 1);
    expect(new StateHasher().add(stats).digest()).not.toBe(hash);
  });

  it('refuses a bad weight or trip time', () => {
    expect(() => new TripStats(0)).toThrow(RangeError);
    expect(() => new TripStats(1.5)).toThrow(RangeError);
    expect(() => new TripStats(0.2).record('haul', -1)).toThrow(RangeError);
    expect(() => new TripStats(0.2).record('haul', Number.NaN)).toThrow(RangeError);
  });
});
