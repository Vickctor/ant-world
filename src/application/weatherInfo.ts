import type { WeatherKind } from '@domain/climate/Weather';
import type { DayPhase } from '@domain/time/DayCycle';

/** The garden's weather (M1-09). */
export interface WeatherInfo {
  readonly kind: WeatherKind;
  /** Garden time (ms) it turned to `kind`, and the garden time now. */
  readonly since: number;
  readonly worldMs: number;
  /** The weather the debug panel holds, if any. */
  readonly forced: WeatherKind | null;
  /** The coming hours' weather, one per hour after the current one. */
  readonly forecast: readonly WeatherKind[];
  /** The hours of each kind since the game was made here (M2-06; not saved). */
  readonly hoursSeen: Readonly<Record<WeatherKind, number>>;
  /** When the current hour began, and how long an hour of weather is (ms, garden time). */
  readonly slotStart: number;
  readonly slotMs: number;
  /** Whether it keeps the ants in. */
  readonly sheltering: boolean;
  /** A cloudburst coming or pouring (M5-03a); null once it has passed. */
  readonly storm: StormInfo | null;
  /** The next dawn's dew (M5-02d); null without a time of day. */
  readonly dew: DewForecast | null;
}

/** A cloudburst (M5-03a, ADR-0127): when it pours (garden time, ms). */
export interface StormInfo {
  readonly fromMs: number;
  readonly untilMs: number;
}

/** The dew the next dawn brings (M5-02d, ADR-0092), from the forecast. */
export interface DewForecast {
  /** When it begins to lie, and when it has dried off (epoch ms, the garden's time). */
  readonly from: number;
  readonly until: number;
  /** The weather at sunrise, and the dew it leaves, 0 (none) … 1 (full). */
  readonly kind: WeatherKind;
  readonly strength: number;
}

/** The garden's time of day (M1-12, ADR-0030). */
export interface DayInfo {
  /** The local clock's time of day, minutes since midnight (the debug hold, if any). */
  readonly minuteOfDay: number;
  readonly phase: DayPhase;
  /** The sun's height (degrees; under 0 it has set) and compass bearing (from north). */
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  /** 0 by day, 1 at night. */
  readonly nightness: number;
  /** Today's sunrise and sunset on the local clock (minutes since midnight). */
  readonly sunriseMin: number;
  readonly sunsetMin: number;
  /** How much dew lies on the grass, 0 … 1. */
  readonly dew: number;
  /** Whether the ants' behaviour follows the time of day (the player's setting). */
  readonly follow: boolean;
  /** The time of day the debug panel holds, if any. */
  readonly overrideMin: number | null;
  /** Share of the outside workers that go out now. */
  readonly outsideShare: number;
  /** The ants keep in for the midday rest (drought or heat). */
  readonly middayRest: boolean;
}
