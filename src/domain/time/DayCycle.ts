import type { WeatherKind } from '../climate/Weather';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { EpochMs } from '../core/units';
import type { Calendar } from './Calendar';

/** The day's numbers (content/balance/day.ts). */
export interface DayBalance {
  readonly latitudeDeg: number;
  readonly twilightDeg: number;
  readonly night: { readonly outsideShare: number };
  readonly middayRest: {
    readonly fromMin: number;
    readonly toMin: number;
    readonly weather: readonly WeatherKind[];
  };
  readonly dew: {
    readonly beforeSunriseMin: number;
    readonly fullAfterSunriseMin: number;
    readonly goneAfterSunriseMin: number;
    /** How much dew each weather's night leaves, 0 … 1 (M5-02d); none where it is missing. */
    readonly strength: Readonly<Partial<Record<WeatherKind, number>>>;
    readonly mgPerAntHour: number;
  };
  readonly dozeMs: readonly [number, number];
  readonly debug: { readonly morningAfterSunriseMin: number };
}

export const DAY_PHASES = ['night', 'dawn', 'day', 'dusk'] as const;
export type DayPhase = (typeof DAY_PHASES)[number];

/** What the save keeps of the day: the player's setting and the debug panel's hold. */
export interface SavedDay {
  /** Whether the ants' behaviour follows the time of day (the player's setting). */
  readonly follow: boolean;
  /** Debug: the time of day held (local clock minutes), or null for the real one. */
  readonly overrideMin: number | null;
}

const DEG = Math.PI / 180;
export const MINUTES_PER_DAY = 1_440;
const NOON_MIN = 720;
/** Degrees of the sun's hour angle per minute of solar time. */
const DEG_PER_MINUTE = 0.25;
/** The sun's centre at sunrise and sunset: refraction and its radius (degrees). */
const HORIZON_DEG = -0.833;
const AXIAL_TILT_DEG = 23.44;
const DAYS_PER_YEAR = 365;
/** Cooper's formula counts the days from 1 January as 1 and shifts them by 284. */
const COOPER_SHIFT = 285;

/** The sun's declination on a day of the year (0 = 1 January; degrees, Cooper's formula). */
export function solarDeclinationDeg(dayOfYear: number): number {
  return AXIAL_TILT_DEG * Math.sin((2 * Math.PI * (COOPER_SHIFT + dayOfYear)) / DAYS_PER_YEAR);
}

/** The sun's height over the horizon (degrees) at a solar time of day (minutes). */
export function sunElevationDeg(latitudeDeg: number, declinationDeg: number, solarMin: number) {
  const lat = latitudeDeg * DEG;
  const dec = declinationDeg * DEG;
  const hour = (solarMin - NOON_MIN) * DEG_PER_MINUTE * DEG;
  const s = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hour);
  return Math.asin(Math.max(-1, Math.min(1, s))) / DEG;
}

/** The sun's compass bearing (degrees from north, clockwise) at a solar time of day. */
export function sunAzimuthDeg(latitudeDeg: number, declinationDeg: number, solarMin: number) {
  const lat = latitudeDeg * DEG;
  const dec = declinationDeg * DEG;
  const hour = (solarMin - NOON_MIN) * DEG_PER_MINUTE * DEG;
  const fromSouth = Math.atan2(
    Math.sin(hour),
    Math.cos(hour) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat),
  );
  return (fromSouth / DEG + 180) % 360;
}

/** Minutes from solar noon to sunset (and from sunrise to noon). */
export function halfDayMin(latitudeDeg: number, declinationDeg: number): number {
  const lat = latitudeDeg * DEG;
  const dec = declinationDeg * DEG;
  const c =
    (Math.sin(HORIZON_DEG * DEG) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG / DEG_PER_MINUTE;
}

/**
 * The garden's time of day (M1-12, ADR-0030): where the sun stands, whether there is dew, and
 * how the ants' behaviour follows it. The local clock stands for solar time at Hungary's
 * latitude (daylight saving taken off), so the sun is up when it is up outside the player's
 * window.
 *
 * `update` works it out afresh from the garden's time, so nothing here but the player's setting
 * and the debug hold goes into the save; live play, a loaded game and time away agree. It
 * allocates nothing.
 */
export class DayCycle implements Hashable {
  readonly #balance: DayBalance;
  #follow: boolean;
  #overrideMin: number | null;
  // What the last update read: the clock's minute, the daylight saving, the weather.
  #clockMin = NOON_MIN;
  #savingMin = 0;
  #weather: WeatherKind | null = null;
  #minuteOfDay = NOON_MIN;
  #solarMin = NOON_MIN;
  #dayOfYear = 0;
  #elevation = 0;
  #azimuth = 180;
  #sunriseMin = 0;
  #sunsetMin = 0;
  #phase: DayPhase = 'day';
  #nightness = 0;
  #dew = 0;
  #outsideShare = 1;
  #middayRest = false;
  #resting = false;

  constructor(saved: SavedDay | null, balance: DayBalance) {
    this.#balance = balance;
    this.#follow = saved?.follow ?? true;
    this.#overrideMin = saved?.overrideMin ?? null;
  }

  /** Whether the ants' behaviour follows the time of day (the player's setting). */
  get follow(): boolean {
    return this.#follow;
  }

  /** Debug: the time of day held (local clock minutes), or null. */
  get overrideMin(): number | null {
    return this.#overrideMin;
  }

  /** The local clock's time of day (minutes since midnight); the debug hold, if any. */
  get minuteOfDay(): number {
    return this.#minuteOfDay;
  }

  /** The local clock's own time of day, whatever the debug panel holds (minutes). */
  get clockMin(): number {
    return this.#clockMin;
  }

  get dayOfYear(): number {
    return this.#dayOfYear;
  }

  /** The sun's height (degrees; under 0 it has set) and compass bearing (from north). */
  get sunElevationDeg(): number {
    return this.#elevation;
  }

  get sunAzimuthDeg(): number {
    return this.#azimuth;
  }

  /** Today's sunrise and sunset on the local clock (minutes since midnight). */
  get sunriseMin(): number {
    return this.#sunriseMin;
  }

  get sunsetMin(): number {
    return this.#sunsetMin;
  }

  get phase(): DayPhase {
    return this.#phase;
  }

  /** 0 by day, 1 at night, in between in the twilight. */
  get nightness(): number {
    return this.#nightness;
  }

  /** How much dew lies on the grass (0 … 1). */
  get dew(): number {
    return this.#dew;
  }

  /** Share of the outside workers that go out now: fewer at night, while the ants follow. */
  get outsideShare(): number {
    return this.#outsideShare;
  }

  /** Whether the ants keep in for the midday rest (dry or hot weather, while they follow). */
  get middayRest(): boolean {
    return this.#middayRest;
  }

  /** Whether the ants rest for the night (MS-05b), not for the midday heat. */
  get nightRest(): boolean {
    return this.#resting && !this.#middayRest;
  }

  /** Whether the ants in the nest doze between their strolls (night or the midday rest). */
  get resting(): boolean {
    return this.#resting;
  }

  /** Sets the player's setting; false if it was already so. */
  setFollow(follow: boolean): boolean {
    if (this.#follow === follow) return false;
    this.#follow = follow;
    this.#derive();
    return true;
  }

  /** Debug: holds the time of day (local minutes), or lets it go with null; false if unchanged. */
  setOverride(minute: number | null): boolean {
    const held =
      minute === null ? null : ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (this.#overrideMin === held) return false;
    this.#overrideMin = held;
    this.#derive();
    return true;
  }

  /** Works the day out at garden time `worldMs`, in `weather` (null where there is none). */
  update(worldMs: EpochMs, calendar: Calendar, weather: WeatherKind | null): void {
    this.#clockMin = calendar.minuteOfDay(worldMs);
    this.#savingMin = calendar.daylightSavingMin(worldMs);
    this.#dayOfYear = calendar.dayOfYear(worldMs);
    this.#weather = weather;
    this.#derive();
  }

  /** Works the sun and its effects out from what the last update read and the settings. */
  #derive(): void {
    const b = this.#balance;
    const saving = this.#savingMin;
    const weather = this.#weather;
    const minute = this.#overrideMin ?? this.#clockMin;
    const solar = (((minute - saving) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const declination = solarDeclinationDeg(this.#dayOfYear);
    const half = halfDayMin(b.latitudeDeg, declination);
    this.#minuteOfDay = minute;
    this.#solarMin = solar;
    this.#elevation = sunElevationDeg(b.latitudeDeg, declination, solar);
    this.#azimuth = sunAzimuthDeg(b.latitudeDeg, declination, solar);
    this.#sunriseMin = NOON_MIN - half + saving;
    this.#sunsetMin = NOON_MIN + half + saving;

    const twilight = b.twilightDeg;
    this.#nightness = Math.max(0, Math.min(1, (twilight - this.#elevation) / (2 * twilight)));
    this.#phase =
      this.#elevation >= twilight
        ? 'day'
        : this.#elevation <= -twilight
          ? 'night'
          : solar < NOON_MIN
            ? 'dawn'
            : 'dusk';
    const strength = weather === null ? 0 : (b.dew.strength[weather] ?? 0);
    this.#dew = strength > 0 ? strength * this.#dewAt(minute) : 0;

    const follow = this.#follow;
    this.#outsideShare = follow ? 1 - this.#nightness * (1 - b.night.outsideShare) : 1;
    this.#middayRest =
      follow &&
      weather !== null &&
      b.middayRest.weather.includes(weather) &&
      solar >= b.middayRest.fromMin &&
      solar < b.middayRest.toMin;
    this.#resting = follow && (this.#nightness >= 0.5 || this.#middayRest);
  }

  save(): SavedDay {
    return { follow: this.#follow, overrideMin: this.#overrideMin };
  }

  /** Only what is saved: the rest follows from the garden's clock. */
  hashInto(hasher: StateHasher): void {
    hasher.bool(this.#follow).float64(this.#overrideMin ?? -1);
  }

  /** The dew at a local minute: from before sunrise, full a while after it, then drying off. */
  #dewAt(minute: number): number {
    const { beforeSunriseMin, fullAfterSunriseMin, goneAfterSunriseMin } = this.#balance.dew;
    let since = minute - this.#sunriseMin;
    if (since > NOON_MIN) since -= MINUTES_PER_DAY;
    if (since < -NOON_MIN) since += MINUTES_PER_DAY;
    if (since < -beforeSunriseMin || since >= goneAfterSunriseMin) return 0;
    if (since <= fullAfterSunriseMin) return 1;
    return 1 - (since - fullAfterSunriseMin) / (goneAfterSunriseMin - fullAfterSunriseMin);
  }

  /** Solar time of day (minutes), for tests and the debug panel. */
  get solarMin(): number {
    return this.#solarMin;
  }
}
