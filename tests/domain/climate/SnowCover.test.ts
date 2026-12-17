import { MOISTURE_BALANCE } from '@content/balance/weather';
import { snowAfter, snowPace } from '@domain/climate/SnowCover';
import { describe, expect, it } from 'vitest';

const SNOW = MOISTURE_BALANCE.snow;

describe('snow on the ground (M4-01b)', () => {
  it('piles up while it snows, up to its deepest', () => {
    expect(snowAfter(0, 'snow', -3, 1, SNOW)).toBe(SNOW.fallMmPerHour);
    expect(snowAfter(SNOW.maxMm - 1, 'snow', -3, 1, SNOW)).toBe(SNOW.maxMm);
  });

  it('stays in the frost, melts above freezing, faster in rain', () => {
    expect(snowAfter(30, 'overcast', -2, 5, SNOW)).toBe(30);
    expect(snowAfter(30, 'clear', 4, 1, SNOW)).toBeCloseTo(30 - 4 * SNOW.meltMmPerDegreeHour);
    expect(snowAfter(30, 'rain', 4, 1, SNOW)).toBeLessThan(snowAfter(30, 'clear', 4, 1, SNOW));
    expect(snowAfter(5, 'heat', 20, 1, SNOW)).toBe(0);
  });

  it('melts over a day or two of thaw', () => {
    let depth = 4 * SNOW.fallMmPerHour;
    let hours = 0;
    while (depth > 0) {
      depth = snowAfter(depth, 'clear', 2, 1, SNOW);
      hours++;
    }
    expect(hours).toBeGreaterThan(8);
    expect(hours).toBeLessThan(48);
  });

  it('slows the ants outside in proportion, down to the slowest pace', () => {
    expect(snowPace(0, SNOW)).toBe(1);
    expect(snowPace(SNOW.slowestFromMm / 2, SNOW)).toBeCloseTo((1 + SNOW.slowestPace) / 2);
    expect(snowPace(SNOW.slowestFromMm * 3, SNOW)).toBeCloseTo(SNOW.slowestPace, 12);
  });
});
