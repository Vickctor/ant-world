import { StatsPresenter } from '@application/presenters/StatsPresenter';
import { pointsIn, type StatsPoint } from '@application/presenters/statsCharts';
import { type ForecastFacts, forecastOf, trendOf } from '@application/presenters/statsSentences';
import { STATS_BALANCE } from '@content/balance/stats';
import { MS_PER_DAY } from '@domain/core/units';
import type { DailyRow } from '@domain/journal/DailySeries';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

function row(day: number, workers: number, more: Partial<DailyRow> = {}): DailyRow {
  return {
    day,
    workers,
    eggs: 4,
    larvae: 3,
    pupae: 2,
    sugarMg: 100,
    proteinMg: 50,
    waterMg: 80,
    hatched: 1,
    departed: 0,
    foods: 3,
    rainMinutes: day % 2 === 0 ? 30 : 0,
    ...more,
  };
}

const ROWS = Array.from({ length: 40 }, (_, k) => row(100 + k, 10 + k));

const FACTS: ForecastFacts = {
  storeMinutes: { sugar: 900, protein: 240, water: null },
  brood: 9,
  room: 300,
  bioScale: 20,
  forecast: ['clear', 'overcast', 'rain'],
  forecastFrom: 50_000,
  hourMs: 3_600_000,
};

function world() {
  return {
    Chronicle: {
      series: ROWS,
      today: { day: 140, hatched: 2, departed: 1, foods: 4, rainMinutes: 12 },
    },
    Brood: { ants: 61, eggs: 4, larvae: 3, pupae: 2, room: 300 },
    Queen: { gone: null },
    Needs: {
      sugar: { storeMg: 99.6, bioDaysLeft: 10 },
      protein: { storeMg: 40, bioDaysLeft: 3 },
      water: { storeMg: 70, bioDaysLeft: Number.POSITIVE_INFINITY },
    },
    Time: { worldMs: 1_000 * MS_PER_DAY, bioScale: 20 },
    Game: { difficulty: 'kid' },
    Weather: null,
  };
}

describe('StatsPresenter', () => {
  it('draws the daily rows of the span as they are, and today so far last', () => {
    const presenter = new StatsPresenter(fakePort(world()), { simpleWords: true });
    presenter.refresh();
    const week = presenter.getSnapshot();
    expect(week.simple).toBe(true);
    expect(week.days).toHaveLength(7);
    expect(week.days.at(-1)).toBe(1_000 * MS_PER_DAY);
    expect(week.days[0]).toBe(994 * MS_PER_DAY);
    const population = week.charts.find((c) => c.id === 'population');
    expect(population?.lines[0]?.values).toEqual([...ROWS.slice(-6).map((r) => r.workers), 60]);
    const stores = week.charts.find((c) => c.id === 'stores');
    expect(stores?.lines.map((l) => l.values.at(-1))).toEqual([100, 40, 70]);
    const life = week.charts.find((c) => c.id === 'life');
    expect(life?.lines.map((l) => l.values.at(-1))).toEqual([2, 1]);
    presenter.show('month');
    expect(presenter.getSnapshot().days).toHaveLength(30);
    presenter.show('all');
    expect(presenter.getSnapshot().days).toHaveLength(41);
  });

  it('shows no charts before the chronicle began its first day', () => {
    const answers = { ...world(), Chronicle: { series: [], today: null } };
    const presenter = new StatsPresenter(fakePort(answers), { simpleWords: false });
    presenter.refresh();
    expect(presenter.getSnapshot().charts).toEqual([]);
  });
});

describe('the stats sentences', () => {
  const points = pointsIn(ROWS, null, 'week', STATS_BALANCE) as StatsPoint[];

  it('tell only what the points show', () => {
    expect(trendOf('population', points, STATS_BALANCE)).toEqual({
      code: 'rose',
      n: { from: 43, to: 49, days: 7 },
    });
    const flat = points.map((p) => ({ ...p, workers: 20 }));
    expect(trendOf('population', flat, STATS_BALANCE)?.code).toBe('steady');
    expect(trendOf('life', points, STATS_BALANCE)).toEqual({
      code: 'lifeTotals',
      n: { hatched: 7, departed: 0, days: 7 },
    });
    expect(trendOf('weather', points, STATS_BALANCE)?.n.rainy).toBe(3);
    const fell = [...points.slice(0, -1), { ...points[6], proteinMg: 10 } as StatsPoint];
    expect(trendOf('stores', fell, STATS_BALANCE)).toMatchObject({
      code: 'storeFell',
      what: 'protein',
      n: { percent: 80 },
    });
    expect(trendOf('stores', points, STATS_BALANCE)?.code).toBe('storesHeld');
    expect(trendOf('population', points.slice(0, 1), STATS_BALANCE)).toBeNull();
  });

  it('estimate from the data now, within the nest’s room', () => {
    expect(forecastOf('population', points, FACTS, STATS_BALANCE)).toEqual({
      code: 'population',
      n: { lo: 67, hi: 91, days: 30 },
    });
    const full = { ...FACTS, room: 50 };
    expect(forecastOf('population', points, full, STATS_BALANCE)?.n.hi).toBe(57);
    expect(forecastOf('brood', points, FACTS, STATS_BALANCE)).toEqual({
      code: 'hatching',
      n: { count: 9, days: 3 },
    });
    expect(forecastOf('stores', points, FACTS, STATS_BALANCE)).toEqual({
      code: 'storeLasts',
      n: { minutes: 240 },
      what: 'protein',
    });
    expect(forecastOf('weather', points, FACTS, STATS_BALANCE)).toEqual({
      code: 'rainAt',
      n: { at: 50_000 + 2 * 3_600_000 },
    });
    const dry = { ...FACTS, forecast: ['clear', 'heat'] as const };
    expect(forecastOf('weather', points, dry, STATS_BALANCE)?.what).toBe('heat');
    expect(forecastOf('life', points, FACTS, STATS_BALANCE)).toBeNull();
  });
});
