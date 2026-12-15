import type { WeatherKind } from '@domain/climate/Weather';
import type { StatsChartId, StatsPoint, StatsSentence } from './statsCharts';

/** How the sentences are drawn from the data (content/balance/stats.ts). */
export interface SentenceRules {
  readonly steadyShare: number;
  readonly storeFellShare: number;
  readonly forecastDays: number;
  readonly slopeDays: number;
  readonly slopeMinDays: number;
  readonly forecastSpread: number;
  readonly broodBioDays: number;
}

/** What the forecasts read besides the points: the colony and the garden now. */
export interface ForecastFacts {
  /** Real minutes each store lasts at today's use; null where nothing uses it. */
  readonly storeMinutes: Readonly<Record<'sugar' | 'protein' | 'water', number | null>>;
  /** All the young now, and the nest's room for ants and young (0: unknown). */
  readonly brood: number;
  readonly room: number;
  /** Biological days per garden day. */
  readonly bioScale: number;
  /** The coming hours' weather, and the garden's time the first of them begins. */
  readonly forecast: readonly WeatherKind[];
  readonly forecastFrom: number;
  readonly hourMs: number;
}

const STORES = [
  ['sugar', 'sugarMg'],
  ['protein', 'proteinMg'],
  ['water', 'waterMg'],
] as const;

/** Rose, fell or held, from the first point to the last. */
function moved(from: number, to: number, rules: SentenceRules, days: number): StatsSentence {
  const steady = Math.abs(to - from) <= Math.max(1, from * rules.steadyShare);
  const code = steady ? 'steady' : to > from ? 'rose' : 'fell';
  return { code, n: { from: Math.round(from), to: Math.round(to), days } };
}

const broodOf = (p: StatsPoint) => p.eggs + p.larvae + p.pupae;

/**
 * The sentence of what the data shows (ADR-0040): only what follows from the points, never a
 * cause. Null with fewer than two points.
 */
export function trendOf(
  id: StatsChartId,
  points: readonly StatsPoint[],
  rules: SentenceRules,
): StatsSentence | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || points.length < 2) return null;
  const days = points.length;
  switch (id) {
    case 'population':
      return moved(first.workers, last.workers, rules, days);
    case 'brood':
      return moved(broodOf(first), broodOf(last), rules, days);
    case 'stores':
      return storesTrend(first, last, rules, days);
    case 'life': {
      let hatched = 0;
      let departed = 0;
      for (const p of points) {
        hatched += p.hatched;
        departed += p.departed;
      }
      return { code: 'lifeTotals', n: { hatched, departed, days } };
    }
    case 'weather': {
      const rainy = points.filter((p) => p.rainMinutes > 0).length;
      return { code: rainy > 0 ? 'rainDays' : 'noRainDays', n: { rainy, days } };
    }
  }
}

/** The store that lost the most of itself, if one lost enough; otherwise they held. */
function storesTrend(
  first: StatsPoint,
  last: StatsPoint,
  rules: SentenceRules,
  days: number,
): StatsSentence {
  let worst: string | null = null;
  let worstShare = rules.storeFellShare;
  for (const [what, field] of STORES) {
    const from = first[field];
    if (from <= 0) continue;
    const lost = (from - last[field]) / from;
    if (lost >= worstShare) {
      worst = what;
      worstShare = lost;
    }
  }
  if (!worst) return { code: 'storesHeld', n: { days } };
  return { code: 'storeFell', n: { percent: Math.round(worstShare * 100), days }, what: worst };
}

/** An estimate where one makes sense (ADR-0040): always as "about", from the data now. */
export function forecastOf(
  id: StatsChartId,
  points: readonly StatsPoint[],
  facts: ForecastFacts,
  rules: SentenceRules,
): StatsSentence | null {
  switch (id) {
    case 'population':
      return populationForecast(points, facts, rules);
    case 'brood':
      return hatchingForecast(facts, rules);
    case 'stores':
      return storesForecast(facts);
    case 'weather':
      return weatherForecast(facts);
    case 'life':
      return null;
  }
}

/**
 * The workers in `forecastDays`: the last days' slope where there are enough of them, or else
 * the young now (they all become workers before then); within the nest's room.
 */
function populationForecast(
  points: readonly StatsPoint[],
  facts: ForecastFacts,
  rules: SentenceRules,
): StatsSentence | null {
  const last = points.at(-1);
  if (!last) return null;
  const recent = points.slice(-rules.slopeDays);
  const start = recent[0];
  const days = rules.forecastDays;
  let estimate = last.workers + facts.brood;
  if (start && recent.length >= rules.slopeMinDays) {
    const slope = (last.workers - start.workers) / (recent.length - 1);
    estimate = Math.max(estimate, last.workers + slope * days);
  }
  if (facts.room > 0) estimate = Math.min(estimate, facts.room);
  const lo = Math.max(0, Math.round(estimate * (1 - rules.forecastSpread)));
  const hi = Math.max(lo, Math.round(estimate * (1 + rules.forecastSpread)));
  return { code: 'population', n: { lo, hi, days } };
}

/** The young now hatch within about the time from egg to worker, in garden days. */
function hatchingForecast(facts: ForecastFacts, rules: SentenceRules): StatsSentence | null {
  if (facts.brood === 0 || !(facts.bioScale > 0)) return { code: 'noHatching', n: {} };
  const days = Math.max(1, Math.ceil(rules.broodBioDays / facts.bioScale));
  return { code: 'hatching', n: { count: facts.brood, days } };
}

/** The store that runs out first at today's use. */
function storesForecast(facts: ForecastFacts): StatsSentence | null {
  let first: string | null = null;
  let minutes = Number.POSITIVE_INFINITY;
  for (const [what] of STORES) {
    const left = facts.storeMinutes[what];
    if (left !== null && left < minutes) {
      first = what;
      minutes = left;
    }
  }
  return first ? { code: 'storeLasts', n: { minutes: Math.round(minutes) }, what: first } : null;
}

/** The first coming hour of rain, or of drought or heat, in the forecast. */
function weatherForecast(facts: ForecastFacts): StatsSentence | null {
  const hours = facts.forecast.length;
  if (hours === 0) return null;
  const at = (k: number) => facts.forecastFrom + k * facts.hourMs;
  const rain = facts.forecast.indexOf('rain');
  if (rain >= 0) return { code: 'rainAt', n: { at: at(rain) } };
  const dry = facts.forecast.findIndex((kind) => kind === 'drought' || kind === 'heat');
  if (dry >= 0) return { code: 'dryAt', n: { at: at(dry) }, what: facts.forecast[dry] };
  return { code: 'noRain', n: { hours } };
}
