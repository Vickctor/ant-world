import { COLD_BALANCE } from '@content/balance/cold';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { ChamberWarmth } from '@domain/climate/ChamberWarmth';
import type { SnowBalance } from '@domain/climate/SnowCover';
import { WeatherPace } from '@domain/labor/WeatherPace';
import type { SimState } from '@domain/sim/SimState';
import type { AirOf, SoilOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { gameMoistureRules, newWeather } from '../../support/climateFixtures';
import { createState } from '../../support/testSimulation';

const SNOW = MOISTURE_BALANCE.snow;
const ZONES = [
  { id: 0, purpose: 'brood', x: 50, y: 80, radiusX: 8, radiusY: 3 },
  { id: 1, purpose: 'store', x: 90, y: 90, radiusX: 8, radiusY: 3 },
] as const;
const LAYOUT = { topVoxel: 99, voxelMm: 2 };

/** A garden whose air is `airC`, and whose soil warms by depth (1 °C per 10 mm). */
const climate = (airC: number): AirOf & SoilOf => ({
  airAt: () => airC,
  soilAt: (depthMm) => airC + depthMm / 10,
  seasonSoilAt: (depthMm) => airC + depthMm / 10,
});

function garden(snowMm: number): SimState {
  const moisture = gameMoistureRules().fresh();
  moisture.snowMm = snowMm;
  return { ...createState(1), moisture, weather: newWeather() };
}

function pace(airC: number | null, snow: SnowBalance | null = SNOW) {
  const warmth = airC === null ? null : new ChamberWarmth(ZONES, LAYOUT, climate(airC));
  return new WeatherPace({ snow, warmth, cold: COLD_BALANCE });
}

describe('WeatherPace (M4-01b, M4-02)', () => {
  it('is full on bare ground in warm air, without a garden or without the snow’s numbers', () => {
    expect(pace(20).outdoor(garden(0))).toBe(1);
    expect(pace(20).outdoor(createState(1))).toBe(1);
    expect(pace(null, null).outdoor(garden(50))).toBe(1);
  });

  it('slows the ants outside on snow', () => {
    expect(pace(null).outdoor(garden(10))).toBeLessThan(1);
    expect(pace(null).outdoor(garden(50))).toBeCloseTo(SNOW.slowestPace, 12);
  });

  it('slows them outside in cold air, and keeps everyone in below 5 °C', () => {
    expect(pace(10).outdoor(garden(0))).toBeLessThan(1);
    expect(pace(10).outdoor(garden(0))).toBeGreaterThan(COLD_BALANCE.activity.slowestPace);
    expect(pace(10).tooColdOut(garden(0))).toBe(false);
    expect(pace(4).tooColdOut(garden(0))).toBe(true);
    expect(pace(null).tooColdOut(garden(0))).toBe(false);
  });

  it('moves the ants in the nest at the warmest chamber’s pace', () => {
    // The deep brood chamber, 38 mm down: 3.8 °C warmer than −2 °C air, so 1.8 °C: at rest.
    expect(pace(-2).indoor(garden(0))).toBeCloseTo(COLD_BALANCE.activity.slowestPace, 12);
    // 8 °C air: the deep chamber at 11.8 °C, between rest and full pace.
    const { restC, fullC, slowestPace } = COLD_BALANCE.activity;
    const share = (11.8 - restC) / (fullC - restC);
    expect(pace(8).indoor(garden(0))).toBeCloseTo(slowestPace + (1 - slowestPace) * share, 9);
    expect(pace(20).indoor(garden(0))).toBe(1);
  });
});
