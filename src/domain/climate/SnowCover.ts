import type { WeatherKind } from './Weather';

/** The snow on the ground's numbers (content/balance/weather.ts, M4-01b). */
export interface SnowBalance {
  /** Fresh snow while it snows (mm of depth per hour). */
  readonly fallMmPerHour: number;
  /** Melt per degree above freezing (mm of depth per °C and hour). */
  readonly meltMmPerDegreeHour: number;
  /** Rain on snow melts it on top of that (mm per hour). */
  readonly rainMeltMmPerHour: number;
  /** The deepest it lies (mm). */
  readonly maxMm: number;
  /** Ants outside walk at this share of their pace on deep snow… */
  readonly slowestPace: number;
  /** …from this depth on (mm); below it, in proportion. */
  readonly slowestFromMm: number;
}

/**
 * The snow's depth after `hours` of `weather` at `airC` (M4-01b, ADR-0079): it piles up while it
 * snows and melts above freezing, faster in rain. Taken over one moisture slot, whose weather
 * and air stay as they are, so live play and a long step work through the same slots.
 */
export function snowAfter(
  depthMm: number,
  weather: WeatherKind,
  airC: number,
  hours: number,
  balance: SnowBalance,
): number {
  if (weather === 'snow') return Math.min(balance.maxMm, depthMm + balance.fallMmPerHour * hours);
  if (depthMm <= 0) return 0;
  const melt =
    Math.max(0, airC) * balance.meltMmPerDegreeHour +
    (weather === 'rain' ? balance.rainMeltMmPerHour : 0);
  return Math.max(0, depthMm - melt * hours);
}

/** How fast the ants walk outside on `depthMm` of snow, `slowestPace` … 1. */
export function snowPace(depthMm: number, balance: SnowBalance): number {
  const deep = Math.min(1, Math.max(0, depthMm) / balance.slowestFromMm);
  return 1 - deep * (1 - balance.slowestPace);
}
