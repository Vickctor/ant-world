import type { DailyRow } from '@domain/journal/DailySeries';

/** The field journal's charts (M2-07e, ADR-0045), in the order the page shows them. */
export const STATS_CHARTS = ['population', 'brood', 'stores', 'life', 'weather'] as const;
export type StatsChartId = (typeof STATS_CHARTS)[number];

/** The three spans: a week, a month, the whole story. */
export const STATS_RANGES = ['week', 'month', 'all'] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

/** One line (or row of bars) of a chart: one value per point. */
export interface ChartLine {
  readonly key: string;
  readonly values: readonly number[];
}

/**
 * A sentence under a chart, as a code and its numbers (the text lives in i18n). `what` names
 * a store or a weather kind where the sentence needs one.
 */
export interface StatsSentence {
  readonly code: string;
  readonly n: Readonly<Record<string, number>>;
  readonly what?: string;
}

export interface StatsChart {
  readonly id: StatsChartId;
  readonly kind: 'line' | 'bars';
  readonly unit: 'ants' | 'mg' | 'minutes';
  readonly lines: readonly ChartLine[];
  readonly trend: StatsSentence | null;
  readonly forecast: StatsSentence | null;
}

/** One point of the charts: a whole garden day, or the day under way so far. */
export type StatsPoint = Omit<DailyRow, 'day'> & { readonly day: number };

/** The charts' lines from the points: which fields each chart draws. */
export const CHART_FIELDS = {
  population: ['workers'],
  brood: ['eggs', 'larvae', 'pupae'],
  stores: ['sugarMg', 'proteinMg', 'waterMg'],
  life: ['hatched', 'departed'],
  weather: ['rainMinutes'],
} as const satisfies Record<StatsChartId, readonly (keyof DailyRow)[]>;

export const CHART_KIND: Record<StatsChartId, StatsChart['kind']> = {
  population: 'line',
  brood: 'line',
  stores: 'line',
  life: 'bars',
  weather: 'bars',
};

export const CHART_UNIT: Record<StatsChartId, StatsChart['unit']> = {
  population: 'ants',
  brood: 'ants',
  stores: 'mg',
  life: 'ants',
  weather: 'minutes',
};

export function linesOf(id: StatsChartId, points: readonly StatsPoint[]): ChartLine[] {
  return CHART_FIELDS[id].map((key) => ({ key, values: points.map((p) => p[key]) }));
}

/** The span's points: the last whole days of `range`, and today's so far. */
export function pointsIn(
  rows: readonly DailyRow[],
  today: StatsPoint | null,
  range: StatsRange,
  spans: { readonly weekDays: number; readonly monthDays: number },
): StatsPoint[] {
  const days = range === 'week' ? spans.weekDays : range === 'month' ? spans.monthDays : 0;
  // A span of N days holds N points with today's among them.
  const whole = days > 0 ? rows.slice(-Math.max(0, days - (today ? 1 : 0))) : rows.slice();
  return today ? [...whole, today] : whole;
}
