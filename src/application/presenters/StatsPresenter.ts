import { STATS_BALANCE } from '@content/balance/stats';
import type { NeedLevel } from '@domain/colony/NeedsEvaluator';
import { MS_PER_DAY, MS_PER_MINUTE } from '@domain/core/units';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import {
  CHART_KIND,
  CHART_UNIT,
  linesOf,
  pointsIn,
  STATS_CHARTS,
  type StatsChart,
  type StatsPoint,
  type StatsRange,
} from './statsCharts';
import { type ForecastFacts, forecastOf, trendOf } from './statsSentences';
import type { Words } from './Words';

export type { StatsChart, StatsRange };

export interface StatsViewModel {
  readonly range: StatsRange;
  /**
   * A garden time on each point's day, for its date: today's now, and whole days before it.
   * The last point is today's.
   */
  readonly days: readonly number[];
  /** The last point is the day under way, so far. */
  readonly today: boolean;
  readonly charts: readonly StatsChart[];
  /** Kid mode: the page's sentences are the short ones. */
  readonly simple: boolean;
}

const NONE: StatsViewModel = { range: 'week', days: [], today: false, charts: [], simple: false };

/**
 * The field journal's statistics (M2-07e, ADR-0040, ADR-0045): the daily rows of the chronicle
 * and today's so far, as five charts over the chosen span, each with what the data shows and,
 * where it makes sense, an estimate.
 */
export class StatsPresenter extends Presenter<StatsViewModel> {
  readonly #port: SimulationPort;
  readonly #words: Words;
  #range: StatsRange = 'week';
  #key = '';

  constructor(port: SimulationPort, words: Words) {
    super(NONE);
    this.#port = port;
    this.#words = words;
  }

  /** The player picked another span. */
  show(range: StatsRange): void {
    this.#range = range;
    this.refresh();
  }

  protected compute(previous: StatsViewModel): StatsViewModel {
    const today = this.#today();
    if (!today) return { ...NONE, range: this.#range };
    const facts = this.#facts();
    const simple = this.#words.simpleWords;
    const key = `${this.#range}|${simple}|${JSON.stringify(today)}|${JSON.stringify(facts)}|${this.#port.query({ type: 'Chronicle' }).series.length}`;
    if (key === this.#key) return previous;
    this.#key = key;
    const rows = this.#port.query({ type: 'Chronicle' }).series;
    const points = pointsIn(rows, today, this.#range, STATS_BALANCE);
    const now = this.#port.query({ type: 'Time' }).worldMs;
    return {
      range: this.#range,
      days: points.map((p) => now - (today.day - p.day) * MS_PER_DAY),
      today: true,
      charts: STATS_CHARTS.map((id) => ({
        id,
        kind: CHART_KIND[id],
        unit: CHART_UNIT[id],
        lines: linesOf(id, points),
        trend: trendOf(id, points, STATS_BALANCE),
        forecast: forecastOf(id, points, facts, STATS_BALANCE),
      })),
      simple,
    };
  }

  /** Today's point: the colony now, and the day's counts so far. */
  #today(): StatsPoint | null {
    const port = this.#port;
    const day = port.query({ type: 'Chronicle' }).today;
    const brood = port.query({ type: 'Brood' });
    const needs = port.query({ type: 'Needs' });
    if (!day || !brood || !needs) return null;
    const queen = port.query({ type: 'Queen' });
    return {
      day: day.day,
      workers: brood.ants - (queen && !queen.gone ? 1 : 0),
      eggs: brood.eggs,
      larvae: brood.larvae,
      pupae: brood.pupae,
      sugarMg: Math.round(needs.sugar.storeMg),
      proteinMg: Math.round(needs.protein.storeMg),
      waterMg: Math.round(needs.water.storeMg),
      hatched: day.hatched,
      departed: day.departed,
      foods: day.foods,
      rainMinutes: day.rainMinutes,
    };
  }

  #facts(): ForecastFacts {
    const port = this.#port;
    const bioScale = port.query({ type: 'Time' }).bioScale;
    const needs = port.query({ type: 'Needs' });
    const brood = port.query({ type: 'Brood' });
    const weather = port.query({ type: 'Weather' });
    const minutes = (need: NeedLevel | undefined) =>
      need && Number.isFinite(need.bioDaysLeft)
        ? Math.round((need.bioDaysLeft * MS_PER_DAY) / bioScale / MS_PER_MINUTE)
        : null;
    return {
      storeMinutes: {
        sugar: minutes(needs?.sugar),
        protein: minutes(needs?.protein),
        water: minutes(needs?.water),
      },
      brood: brood ? brood.eggs + brood.larvae + brood.pupae : 0,
      room: brood?.room ?? 0,
      bioScale,
      forecast: weather?.forecast ?? [],
      forecastFrom: weather ? weather.slotStart + weather.slotMs : 0,
      hourMs: weather?.slotMs ?? 0,
    };
  }
}
