import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';
import { ALWAYS_SUMMER, SEASONS, type Season, type SeasonOf } from '../time/Season';
import { WEATHER_KINDS, type Weather, type WeatherKind } from './Weather';

/** The weather's numbers (content/balance/weather.ts). */
export interface WeatherBalance {
  readonly slotMs: number;
  readonly historySlots: number;
  readonly backlogSlots: number;
  /**
   * Per hour and season (M4-01): from each kind, the chance of each kind next; every row sums
   * to 1.
   */
  readonly transitions: Readonly<Record<Season, WeatherTable>>;
  readonly shelter: readonly WeatherKind[];
  readonly forecastHours: number;
}

/** One season's chances: from each kind, the chance of each kind next. */
export type WeatherTable = Readonly<Record<WeatherKind, Readonly<Record<WeatherKind, number>>>>;

const SLOT_SALT = hashString('weather-slot');
const ROW_TOLERANCE = 1e-9;

/**
 * The weather's Markov chain (docs/ARCHITECTURE.md "Évszak, időjárás és a véletlen világ"):
 * each garden hour draws from its own stream, seeded from the game's seed and the hour's
 * index, so an hour brings the same weather whether it passes live or in a long step. The
 * next hour depends only on the hour before it, and on the season the hour falls in (M4-01):
 * each season has its own chances.
 */
export class WeatherChain {
  /** An hour of weather (ms of garden time). */
  readonly slotMs: number;
  readonly #seed: number;
  /** The seasons' rows, one table of n × n after the other, in the order of `SEASONS`. */
  readonly #rows: Float64Array;
  readonly #stationary: Float64Array;
  readonly #shelter: Uint8Array;
  readonly #seasons: SeasonOf;

  constructor(seed: number, balance: WeatherBalance, seasons: SeasonOf = ALWAYS_SUMMER) {
    const n = WEATHER_KINDS.length;
    this.slotMs = balance.slotMs;
    this.#seed = seed >>> 0;
    this.#seasons = seasons;
    this.#rows = new Float64Array(SEASONS.length * n * n);
    this.#stationary = new Float64Array(SEASONS.length * n);
    for (let k = 0; k < SEASONS.length; k++) {
      const season = SEASONS[k] ?? 'summer';
      const rows = this.#rows.subarray(k * n * n, (k + 1) * n * n);
      fillRows(rows, balance.transitions[season], season);
      this.#stationary.set(stationary(rows, n), k * n);
    }
    this.#shelter = new Uint8Array(n);
    for (const kind of balance.shelter) this.#shelter[WEATHER_KINDS.indexOf(kind)] = 1;
  }

  /** How often each kind comes over a long run of a season (the chain's stationary distribution). */
  share(kind: WeatherKind, season: Season = 'summer'): number {
    return (
      this.#stationary[
        SEASONS.indexOf(season) * WEATHER_KINDS.length + WEATHER_KINDS.indexOf(kind)
      ] ?? 0
    );
  }

  /** Whether `kind` keeps the ants in. */
  shelters(kind: WeatherKind): boolean {
    return this.#shelter[WEATHER_KINDS.indexOf(kind)] === 1;
  }

  /** The weather of hour `slot` after an hour of `from`. */
  next(from: WeatherKind, slot: number): WeatherKind {
    const n = WEATHER_KINDS.length;
    return this.#pick(
      this.#rows,
      this.#season(slot) * n * n + WEATHER_KINDS.indexOf(from) * n,
      slot,
    );
  }

  /** The weather of hour `slot` after `from`: a cloudburst's rain, or what the chain draws. */
  drawn(weather: Weather, from: WeatherKind, slot: number): WeatherKind {
    return weather.storm?.covers(slot) ? 'rain' : this.next(from, slot);
  }

  /** The weather of hour `slot` with no hour before it: a new garden, or after a long absence. */
  first(slot: number): WeatherKind {
    return this.#pick(this.#stationary, this.#season(slot) * WEATHER_KINDS.length, slot);
  }

  /** The index of the season hour `slot` falls in. */
  #season(slot: number): number {
    return SEASONS.indexOf(this.#seasons.seasonAt(slot * this.slotMs));
  }

  /**
   * The weather of the `out.length` hours after the current one, as the chain will draw
   * them; a forced weather holds. Without a current hour it fills nothing.
   */
  forecast(weather: Weather, out: WeatherKind[]): void {
    const slot = weather.slot;
    if (slot === null) return;
    let kind = weather.kind;
    for (let h = 0; h < out.length; h++) {
      kind = weather.forced ?? this.drawn(weather, kind, slot + 1 + h);
      out[h] = kind;
    }
  }

  #pick(table: Float64Array, offset: number, slot: number): WeatherKind {
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ SLOT_SALT, this.#seed), slot)));
    let roll = rng.float();
    const n = WEATHER_KINDS.length;
    for (let j = 0; j < n; j++) {
      roll -= table[offset + j] ?? 0;
      if (roll < 0) return WEATHER_KINDS[j] ?? 'clear';
    }
    // Rounding: the last kind with any chance.
    for (let j = n - 1; j >= 0; j--) {
      if ((table[offset + j] ?? 0) > 0) return WEATHER_KINDS[j] ?? 'clear';
    }
    return 'clear';
  }
}

/** One season's table into `rows` (n × n), checked: no negative chance, every row sums to 1. */
function fillRows(rows: Float64Array, table: WeatherTable, season: Season): void {
  const n = WEATHER_KINDS.length;
  for (let i = 0; i < n; i++) {
    const from = WEATHER_KINDS[i] ?? 'clear';
    let sum = 0;
    for (let j = 0; j < n; j++) {
      const p = table[from][WEATHER_KINDS[j] ?? 'clear'];
      if (!(p >= 0))
        throw new RangeError(`Bad ${season} weather chance ${from} → ${WEATHER_KINDS[j]}`);
      rows[i * n + j] = p;
      sum += p;
    }
    if (Math.abs(sum - 1) > ROW_TOLERANCE) {
      throw new RangeError(`${season} weather chances from ${from} sum to ${sum}, not 1`);
    }
  }
}

/** The chain's long-run distribution, by power iteration. */
function stationary(rows: Float64Array, n: number): Float64Array {
  let p = new Float64Array(n).fill(1 / n);
  let q = new Float64Array(n);
  for (let iteration = 0; iteration < 10_000; iteration++) {
    q.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) q[j] = (q[j] ?? 0) + (p[i] ?? 0) * (rows[i * n + j] ?? 0);
    }
    let change = 0;
    for (let j = 0; j < n; j++) change += Math.abs((q[j] ?? 0) - (p[j] ?? 0));
    [p, q] = [q, p];
    if (change < 1e-13) break;
  }
  return p;
}
