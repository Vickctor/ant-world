import { SEASON_BALANCE } from '@content/balance/seasons';
import { soilTemperatureC } from '@domain/time/SoilTemperature';
import { describe, expect, it } from 'vitest';

const JULY = 196;
const JANUARY = 15;
const at = (
  day: number,
  min: number,
  depth: number,
  weather: 'clear' | 'heat' | 'snow' = 'clear',
) => soilTemperatureC(day, min, weather, depth, SEASON_BALANCE);

function dayMean(day: number, depth: number): number {
  let sum = 0;
  for (let m = 0; m < 1440; m += 10) sum += at(day, m, depth);
  return sum / 144;
}

function dayRange(day: number, depth: number): number {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let m = 0; m < 1440; m += 10) {
    const t = at(day, m, depth);
    low = Math.min(low, t);
    high = Math.max(high, t);
  }
  return high - low;
}

describe('soilTemperatureC (M4-02)', () => {
  it('is about 23 °C in a July nest and a little above freezing in January', () => {
    expect(dayMean(JULY, 70)).toBeGreaterThan(22);
    expect(dayMean(JULY, 70)).toBeLessThan(24.5);
    expect(dayMean(JANUARY, 70)).toBeGreaterThan(0);
    expect(dayMean(JANUARY, 70)).toBeLessThan(3);
  });

  it('damps the day with depth, so a deep chamber barely feels it', () => {
    expect(dayRange(JULY, 0)).toBeGreaterThan(10);
    expect(dayRange(JULY, 100)).toBeLessThan(dayRange(JULY, 30));
    expect(dayRange(JULY, 200)).toBeLessThan(3);
  });

  it('keeps a deep chamber warmer than a shallow one in winter, and cooler in summer', () => {
    expect(dayMean(JANUARY, 200)).toBeGreaterThan(dayMean(JANUARY, 30));
    expect(dayMean(JULY, 200)).toBeLessThan(dayMean(JULY, 30));
  });

  it('peaks later in the day deeper down', () => {
    const peak = (depth: number) => {
      let best = 0;
      for (let m = 0; m < 1440; m += 5) if (at(JULY, m, depth) > at(JULY, best, depth)) best = m;
      return best;
    };
    expect(peak(100)).toBeGreaterThan(peak(0) + 120);
  });

  it('carries a heat wave down, weaker with depth', () => {
    const shift = (depth: number) => at(JULY, 600, depth, 'heat') - at(JULY, 600, depth);
    expect(shift(30)).toBeGreaterThan(shift(150));
    expect(shift(150)).toBeGreaterThan(2);
  });
});
