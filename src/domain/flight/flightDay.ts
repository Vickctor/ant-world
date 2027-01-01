import type { EntranceWatch } from '../entrance/EntranceWatch';
import type { SimState } from '../sim/SimState';
import type { FlightBalance } from './FlightBalance';

export const DAY_SIGNS = ['warm', 'humid', 'calm'] as const;
/** What makes a day good for the flight: warmth, damp air after rain, and no rain coming. */
export type DaySign = (typeof DAY_SIGNS)[number];

export const FLIGHT_STOPS = ['none', 'season', 'night', 'rain', 'sealed', 'snow'] as const;
/** Why they cannot fly now; `none`: there are no winged ants waiting. */
export type FlightStop = (typeof FLIGHT_STOPS)[number];

export interface FlightDay {
  readonly signs: Readonly<Record<DaySign, boolean>>;
  /** How many of them the day has (0 … 3). */
  readonly count: number;
  /** Null: they may fly now. */
  readonly stop: FlightStop | null;
}

/** The day as the winged ants feel it (M6-02). */
export class FlightSky {
  readonly #balance: FlightBalance;
  readonly #watch: Pick<EntranceWatch, 'rainAhead'>;
  readonly #hourMs: number;

  /** `hourMs`: an hour of weather. */
  constructor(balance: FlightBalance, watch: Pick<EntranceWatch, 'rainAhead'>, hourMs: number) {
    this.#balance = balance;
    this.#watch = watch;
    this.#hourMs = hourMs;
  }

  dayNow(state: SimState): FlightDay {
    const { weather, season, clock } = state;
    const { warmC, rainHours } = this.#balance.day;
    const now = clock.worldMs;
    const kind = weather?.kind ?? 'clear';
    const slot = weather?.slot ?? Math.floor(now / this.#hourMs);
    const rained = (weather?.lastSlotOf('rain', slot - rainHours, slot - 1) ?? -1) >= 0;
    const signs = {
      warm: (season?.airAt(now, kind) ?? warmC) >= warmC,
      humid: rained && kind !== 'drought',
      calm: !this.#watch.rainAhead(state) && !weather?.burstAhead,
    };
    const count = DAY_SIGNS.filter((sign) => signs[sign]).length;
    return { signs, count, stop: this.#stopNow(state) };
  }

  #stopNow({ flight, season, clock, weather, temporary }: SimState): FlightStop | null {
    if (!flight?.ready || !season) return 'none';
    const now = clock.worldMs;
    const { flying, day } = this.#balance;
    const yearDay = season.yearDay(now);
    if (yearDay < flying.fromDay || yearDay >= flying.toDay) return 'season';
    if (weather?.kind === 'rain') return 'rain';
    if (weather?.kind === 'snow') return 'snow';
    const minute = season.minuteOfDay(now);
    if (minute < day.fromMin || minute >= day.toMin) return 'night';
    return temporary?.seal.shut ? 'sealed' : null;
  }
}
