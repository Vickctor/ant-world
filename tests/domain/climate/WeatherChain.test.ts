import { WEATHER_BALANCE } from '@content/balance/weather';
import { WEATHER_KINDS, type WeatherKind } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import { describe, expect, it } from 'vitest';
import { gameChain, newWeather } from '../../support/climateFixtures';

/** `hours` of weather drawn one after the other from slot `start`. */
function run(chain: WeatherChain, start: number, hours: number): WeatherKind[] {
  const out: WeatherKind[] = [];
  let kind = chain.first(start);
  out.push(kind);
  for (let slot = start + 1; slot < start + hours; slot++) {
    kind = chain.next(kind, slot);
    out.push(kind);
  }
  return out;
}

/** How many runs of `kind`, and their mean length. */
function episodes(hours: readonly WeatherKind[], kind: WeatherKind) {
  let count = 0;
  let length = 0;
  for (let h = 0; h < hours.length; h++) {
    if (hours[h] !== kind) continue;
    length++;
    if (hours[h - 1] !== kind) count++;
  }
  return { count, meanHours: count > 0 ? length / count : 0 };
}

describe('WeatherChain', () => {
  it('refuses a table whose rows do not add up to one', () => {
    const summer = WEATHER_BALANCE.transitions.summer;
    const transitions = {
      ...WEATHER_BALANCE.transitions,
      summer: { ...summer, rain: { ...summer.rain, clear: 0.5 } },
    };
    expect(() => new WeatherChain(1, { ...WEATHER_BALANCE, transitions })).toThrow(RangeError);
  });

  it('draws the same weather for the same seed and slot, whenever it is asked', () => {
    const a = run(gameChain(42), 500_000, 400);
    const b = run(gameChain(42), 500_000, 400);
    expect(b).toEqual(a);
    expect(run(gameChain(43), 500_000, 400)).not.toEqual(a);
  });

  // A shower on about half of the days since M5-02d (ADR-0092); a third before.
  it('gives a summer: mostly clear, a short shower on about half of days, dry and hot spells', () => {
    const chain = gameChain(7);
    const days = 10_000;
    const hours = run(chain, 400_000, days * 24);
    const share = (kind: WeatherKind) => hours.filter((h) => h === kind).length / hours.length;
    for (const kind of WEATHER_KINDS) {
      expect(Math.abs(share(kind) - chain.share(kind))).toBeLessThan(0.012);
    }
    expect(share('clear')).toBeGreaterThan(0.45);
    const rain = episodes(hours, 'rain');
    expect(rain.count / days).toBeGreaterThan(0.4);
    expect(rain.count / days).toBeLessThan(0.55);
    expect(rain.meanHours).toBeGreaterThan(1.6);
    expect(rain.meanHours).toBeLessThan(2.4);
    const dryOrHot = episodes(hours, 'drought').count + episodes(hours, 'heat').count;
    // One or two dry or hot spells a week.
    expect((dryOrHot / days) * 7).toBeGreaterThan(1);
    expect((dryOrHot / days) * 7).toBeLessThan(3);
  });

  it('keeps the ants in only in the rain and the snow (M4-01)', () => {
    const chain = gameChain(1);
    expect(WEATHER_KINDS.filter((kind) => chain.shelters(kind))).toEqual(['rain', 'snow']);
  });

  it('forecasts exactly what it will draw, and a held weather holds', () => {
    const chain = gameChain(42);
    const weather = newWeather();
    const start = 480_000;
    weather.enter(start, chain.first(start), start * chain.slotMs);
    const forecast: WeatherKind[] = new Array(12).fill('clear');
    chain.forecast(weather, forecast);
    let kind = weather.kind;
    for (let h = 0; h < 12; h++) {
      const slot = start + 1 + h;
      kind = chain.next(kind, slot);
      weather.enter(slot, kind, slot * chain.slotMs);
      expect(weather.kind).toBe(forecast[h]);
    }
    weather.force('heat', 0);
    chain.forecast(weather, forecast);
    expect(new Set(forecast)).toEqual(new Set(['heat']));
  });
});

describe('the weather by season (M4-01)', () => {
  const winterOnly = { seasonAt: () => 'winter' as const };
  const springOnly = { seasonAt: () => 'spring' as const };

  it('keeps summer as the garden’s weather before the seasons', () => {
    const plain = new WeatherChain(3, WEATHER_BALANCE);
    const summer = new WeatherChain(3, WEATHER_BALANCE, { seasonAt: () => 'summer' });
    expect(run(summer, 2_000, 500)).toEqual(run(plain, 2_000, 500));
    expect(plain.share('snow')).toBe(0);
  });

  it('snows in winter on about one day in three, without heat or dry spells', () => {
    const chain = new WeatherChain(5, WEATHER_BALANCE, winterOnly);
    const hours = run(chain, 10_000, 24 * 200);
    const snowyDays = new Set<number>();
    for (let h = 0; h < hours.length; h++)
      if (hours[h] === 'snow') snowyDays.add(Math.floor(h / 24));
    expect(snowyDays.size / 200).toBeGreaterThan(0.15);
    expect(snowyDays.size / 200).toBeLessThan(0.45);
    expect(hours.filter((kind) => kind === 'heat' || kind === 'drought')).toEqual([]);
    expect(chain.share('overcast', 'winter')).toBeGreaterThan(chain.share('clear', 'winter'));
  });

  it('rains more often in spring than in summer, and never snows', () => {
    const chain = new WeatherChain(5, WEATHER_BALANCE, springOnly);
    expect(chain.share('rain', 'spring')).toBeGreaterThan(1.5 * chain.share('rain', 'summer'));
    expect(chain.share('snow', 'spring')).toBeLessThan(1e-9);
    expect(chain.share('heat', 'spring')).toBeLessThan(1e-9);
  });

  it('draws each hour by the season it falls in', () => {
    const asked: number[] = [];
    const chain = new WeatherChain(1, WEATHER_BALANCE, {
      seasonAt: (ms) => {
        asked.push(ms);
        return 'summer';
      },
    });
    chain.next('clear', 7);
    chain.first(9);
    expect(asked).toEqual([7 * WEATHER_BALANCE.slotMs, 9 * WEATHER_BALANCE.slotMs]);
  });
});
