import { WeatherAnswers } from '@application/queries/weatherAnswers';
import { DAY_BALANCE } from '@content/balance/day';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { WeatherKind } from '@domain/climate/Weather';
import { describe, expect, it } from 'vitest';
import { gameChain, newWeather } from '../../support/climateFixtures';

const HOUR = WEATHER_BALANCE.slotMs;
const MINUTE = 60_000;
/** A garden hour, on a whole hour: midnight on the local clock below. */
const SLOT = 500_000;
const NOW = SLOT * HOUR + 10 * MINUTE;

function answers(kind: WeatherKind) {
  const weather = newWeather();
  weather.enter(SLOT, kind, SLOT * HOUR);
  weather.force(kind, SLOT * HOUR);
  const parts = { chain: gameChain(7), forecastHours: 6, dew: DAY_BALANCE.dew };
  return { weather, answers: new WeatherAnswers(parts) };
}

describe('the dew in the forecast (M5-02d, ADR-0092)', () => {
  // 00:10 on the local clock, sunrise at 04:50.
  const day = { clockMin: 10, sunriseMin: 290 };

  it('tells when the next dawn’s dew lies, and how much the weather at sunrise leaves', () => {
    for (const [kind, strength] of [
      ['clear', 1],
      ['drought', 0.7],
      ['heat', 0.5],
      ['rain', 0],
    ] as const) {
      const { weather, answers: a } = answers(kind);
      const dew = a.info(weather, NOW, day)?.dew;
      const sunrise = SLOT * HOUR + 290 * MINUTE;
      expect(dew).toEqual({
        from: sunrise - DAY_BALANCE.dew.beforeSunriseMin * MINUTE,
        until: sunrise + DAY_BALANCE.dew.goneAfterSunriseMin * MINUTE,
        kind,
        strength,
      });
    }
  });

  it('looks to tomorrow’s dawn once today’s sun is up, and stays put while the clock runs', () => {
    const { weather, answers: a } = answers('clear');
    const later = { clockMin: 300, sunriseMin: 290 };
    const first = a.info(weather, NOW + 290 * MINUTE, later)?.dew;
    const next = a.info(weather, NOW + 290 * MINUTE + 20_000, later)?.dew;
    const before = DAY_BALANCE.dew.beforeSunriseMin;
    expect(first?.from).toBe(SLOT * HOUR + (290 + 24 * 60 - before) * MINUTE);
    expect(next).toEqual(first);
    // Still six hours on the HUD.
    expect(a.info(weather, NOW, day)?.forecast).toHaveLength(6);
  });

  it('has none without a time of day', () => {
    const { weather, answers: a } = answers('clear');
    expect(a.info(weather, NOW)?.dew).toBeNull();
  });
});
