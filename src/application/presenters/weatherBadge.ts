import type { WeatherKind } from '@domain/climate/Weather';
import type { DewForecast, SimulationPort, WeatherInfo } from '../SimulationPort';

/** One coming hour of the forecast (M1-09). */
export interface ForecastHour {
  /** When the hour begins (epoch ms, the garden's time). */
  readonly at: number;
  readonly kind: WeatherKind;
  /** Dew lies on the grass in this hour (M5-02d). */
  readonly dew: boolean;
}

/** How much dew the next dawn brings (M5-02d): full, some (a dry or hot night), none. */
export type DewLevel = 'full' | 'some' | 'none';

/** The next dawn's dew on the HUD (M5-02d, ADR-0092). */
export interface DewBadge {
  readonly level: DewLevel;
  /** When it begins to lie, and when it has dried off (epoch ms, the garden's time). */
  readonly from: number;
  readonly until: number;
  /** Dew lies on the grass now. */
  readonly now: boolean;
}

/** The garden's weather on the HUD (M1-09). */
export interface WeatherBadge {
  readonly kind: WeatherKind;
  /** Since when (epoch ms, the garden's time). */
  readonly since: number;
  /** The debug panel holds it. */
  readonly forced: boolean;
  /** The ants wait it out in the nest. */
  readonly sheltering: boolean;
  /** The midday rest in drought or heat (M1-12): the ants keep in until the afternoon. */
  readonly middayRest: boolean;
  /** The coming hours, one per hour. */
  readonly forecast: readonly ForecastHour[];
  /** The next dawn's dew (M5-02d); null without a time of day. */
  readonly dew: DewBadge | null;
}

/** A dawn whose dew is at least this strong counts as full on the HUD. */
const FULL_DEW = 0.9;

/** The weather; the previous badge while the hour, the weather and the dew stay. */
export function weatherBadge(
  port: SimulationPort,
  previous: WeatherBadge | null,
): WeatherBadge | null {
  const info = port.query({ type: 'Weather' });
  if (!info) return null;
  const day = port.query({ type: 'Day' });
  const middayRest = day?.middayRest ?? false;
  const dew = dewBadge(info.dew, (day?.dew ?? 0) > 0);
  const first = info.slotStart + info.slotMs;
  const badge: WeatherBadge = {
    kind: info.kind,
    since: info.since,
    forced: info.forced !== null,
    sheltering: info.sheltering,
    middayRest,
    forecast: info.forecast.map((kind, k) => forecastHour(first + k * info.slotMs, kind, info)),
    dew,
  };
  return previous && sameBadge(previous, badge) ? previous : badge;
}

function dewBadge(dew: DewForecast | null, now: boolean): DewBadge | null {
  if (!dew) return null;
  const level = dew.strength >= FULL_DEW ? 'full' : dew.strength > 0 ? 'some' : 'none';
  return { level, from: dew.from, until: dew.until, now };
}

function forecastHour(at: number, kind: WeatherKind, info: WeatherInfo): ForecastHour {
  const dew = info.dew;
  const wet = dew !== null && dew.strength > 0 && at < dew.until && at + info.slotMs > dew.from;
  return { at, kind, dew: wet };
}

function sameBadge(a: WeatherBadge, b: WeatherBadge): boolean {
  return (
    a.kind === b.kind &&
    a.since === b.since &&
    a.forced === b.forced &&
    a.sheltering === b.sheltering &&
    a.middayRest === b.middayRest &&
    a.forecast.length === b.forecast.length &&
    a.forecast.every(
      (h, k) =>
        h.at === b.forecast[k]?.at &&
        h.kind === b.forecast[k]?.kind &&
        h.dew === b.forecast[k]?.dew,
    ) &&
    sameDew(a.dew, b.dew)
  );
}

function sameDew(a: DewBadge | null, b: DewBadge | null): boolean {
  if (a === null || b === null) return a === b;
  return a.level === b.level && a.from === b.from && a.until === b.until && a.now === b.now;
}
