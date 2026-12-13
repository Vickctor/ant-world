import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';
import { WEATHER_KINDS, type Weather, type WeatherKind } from './Weather';

/** The weather's numbers (content/balance/weather.ts). */
export interface WeatherBalance {
  readonly slotMs: number;
  readonly historySlots: number;
  readonly backlogSlots: number;
  /** Per hour: from each kind, the chance of each kind next; every row sums to 1. */
  readonly transitions: Readonly<Record<WeatherKind, Readonly<Record<WeatherKind, number>>>>;
  readonly shelter: readonly WeatherKind[];
  readonly forecastHours: number;
}

const SLOT_SALT = hashString('weather-slot');
const ROW_TOLERANCE = 1e-9;

/**
 * The weather's Markov chain (docs/ARCHITECTURE.md "Évszak, időjárás és a véletlen világ"):
 * each garden hour draws from its own stream, seeded from the game's seed and the hour's
 * index, so an hour brings the same weather whether it passes live or in a long step. The
 * next hour depends only on the hour before it.
 */
export class WeatherChain {
  /** An hour of weather (ms of garden time). */
  readonly slotMs: number;
  readonly #seed: number;
  readonly #rows: Float64Array;
  readonly #stationary: Float64Array;
  readonly #shelter: Uint8Array;

  constructor(seed: number, balance: WeatherBalance) {
    const n = WEATHER_KINDS.length;
    this.slotMs = balance.slotMs;
    this.#seed = seed >>> 0;
    this.#rows = new Float64Array(n * n);
    for (let i = 0; i < n; i++) {
      const from = WEATHER_KINDS[i] ?? 'clear';
      let sum = 0;
      for (let j = 0; j < n; j++) {
        const p = balance.transitions[from][WEATHER_KINDS[j] ?? 'clear'];
        if (!(p >= 0)) throw new RangeError(`Bad weather chance ${from} → ${WEATHER_KINDS[j]}`);
        this.#rows[i * n + j] = p;
        sum += p;
      }
      if (Math.abs(sum - 1) > ROW_TOLERANCE) {
        throw new RangeError(`Weather chances from ${from} sum to ${sum}, not 1`);
      }
    }
    this.#stationary = stationary(this.#rows, n);
    this.#shelter = new Uint8Array(n);
    for (const kind of balance.shelter) this.#shelter[WEATHER_KINDS.indexOf(kind)] = 1;
  }

  /** How often each kind comes over a long run (the chain's stationary distribution). */
  share(kind: WeatherKind): number {
    return this.#stationary[WEATHER_KINDS.indexOf(kind)] ?? 0;
  }

  /** Whether `kind` keeps the ants in. */
  shelters(kind: WeatherKind): boolean {
    return this.#shelter[WEATHER_KINDS.indexOf(kind)] === 1;
  }

  /** The weather of hour `slot` after an hour of `from`. */
  next(from: WeatherKind, slot: number): WeatherKind {
    const n = WEATHER_KINDS.length;
    return this.#pick(this.#rows, WEATHER_KINDS.indexOf(from) * n, slot);
  }

  /** The weather of hour `slot` with no hour before it: a new garden, or after a long absence. */
  first(slot: number): WeatherKind {
    return this.#pick(this.#stationary, 0, slot);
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
      kind = weather.forced ?? this.next(kind, slot + 1 + h);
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
