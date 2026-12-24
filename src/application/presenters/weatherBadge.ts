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

/** The weather, its forecast and the dew. */
export function weatherBadge(port: SimulationPort): WeatherBadge | null {
  const info = port.query({ type: 'Weather' });
  if (!info) return null;
  const day = port.query({ type: 'Day' });
  const middayRest = day?.middayRest ?? false;
  const dew = dewBadge(info.dew, (day?.dew ?? 0) > 0);
  const first = info.slotStart + info.slotMs;
  return {
    kind: info.kind,
    since: info.since,
    forced: info.forced !== null,
    sheltering: info.sheltering,
    middayRest,
    forecast: info.forecast.map((kind, k) => forecastHour(first + k * info.slotMs, kind, info)),
    dew,
  };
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
