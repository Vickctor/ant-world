import type { MoistureBalance, MoistureLayout } from './MoistureRules';
import { WEATHER_KINDS, type WeatherKind } from './Weather';

/**
 * The ground's moisture over one slot (M1-09, ADR-0027): rain soaks it, less under stones,
 * leaves and grass, and it dries at the weather's rate, slower where it is sheltered. Each
 * cell's factors depend only on its shelter and the weather, so they are worked out once per
 * kind of weather (M7-02: the forest's ten thousand cells, slot after slot).
 */
export class GroundMoistureStep {
  /** Per weather kind and cell: what drying leaves of the moisture in a slot. */
  readonly #keep = new Map<WeatherKind, Float64Array>();
  /** Per cell: what rain leaves of the dryness in a slot. */
  readonly #soak: Float64Array;

  constructor(balance: MoistureBalance, shelter: Float64Array, hours: number) {
    const { rainPerHour, evaporationPerHour, shelterSlowsDrying } = balance.surface;
    this.#soak = shelter.map((s) => Math.exp(-rainPerHour * (1 - s) * hours));
    for (const kind of WEATHER_KINDS) {
      const drying = evaporationPerHour[kind];
      this.#keep.set(
        kind,
        shelter.map((s) => Math.exp(-drying * (1 - shelterSlowsDrying * s) * hours)),
      );
    }
  }

  advance(values: Float64Array, weather: WeatherKind): void {
    const keep = this.#keep.get(weather);
    if (!keep) return;
    const soak = this.#soak;
    const rain = weather === 'rain';
    for (let c = 0; c < values.length; c++) {
      let m = values[c] ?? 0;
      if (rain) m = 1 - (1 - m) * (soak[c] ?? 1);
      m *= keep[c] ?? 1;
      values[c] = clamp01(m);
    }
  }
}

/**
 * The nest slice's moisture over one slot (M1-09, ADR-0027): the top row draws water from the
 * wetter ground above it, water above field capacity drains down, every cell evens out with
 * its neighbours, and the bottom keeps to the deep soil's moisture.
 */
export class NestMoistureStep {
  readonly #balance: MoistureBalance;
  readonly #layout: MoistureLayout;
  readonly #hours: number;
  readonly #flux: Float64Array;
  readonly #change: Float64Array;

  constructor(balance: MoistureBalance, layout: MoistureLayout, cells: number, hours: number) {
    this.#balance = balance;
    this.#layout = layout;
    this.#hours = hours;
    this.#flux = new Float64Array(cells);
    this.#change = new Float64Array(cells);
  }

  advance(values: Float64Array, ground: Float64Array, weather: WeatherKind): void {
    this.#topRow(values, ground, weather);
    this.#percolate(values);
    this.#diffuse(values);
    this.#deepen(values);
  }

  /** The top row: water in from the wetter ground above, a little drying. */
  #topRow(values: Float64Array, ground: Float64Array, weather: WeatherKind): void {
    const b = this.#balance.nest;
    const h = this.#hours;
    const { nestCols: cols, above } = this.#layout;
    const drying = this.#balance.surface.evaporationPerHour[weather] * b.topDrying;
    const infiltration = 1 - Math.exp(-b.infiltrationPerHour * h);
    const topKeep = Math.exp(-drying * h);
    for (let col = 0; col < cols; col++) {
      const wetter = (ground[above[col] ?? 0] ?? 0) - (values[col] ?? 0);
      let m = values[col] ?? 0;
      if (wetter > 0) m += wetter * infiltration;
      values[col] = m * topKeep;
    }
  }

  /** Water above field capacity drains a row down; the bottom row's leaves the slice. */
  #percolate(values: Float64Array): void {
    const b = this.#balance.nest;
    const cols = this.#layout.nestCols;
    const flux = this.#flux;
    const drain = 1 - Math.exp(-b.percolationPerHour * this.#hours);
    for (let c = 0; c < values.length; c++) {
      flux[c] = Math.max(0, (values[c] ?? 0) - b.fieldCapacity) * drain;
    }
    for (let c = 0; c < values.length; c++) {
      let m = (values[c] ?? 0) - (flux[c] ?? 0);
      if (c >= cols) m += flux[c - cols] ?? 0;
      values[c] = m;
    }
  }

  /** Every cell evens out with its four neighbours (the change is added by `#deepen`). */
  #diffuse(values: Float64Array): void {
    const { nestCols: cols, nestRows: rows } = this.#layout;
    const change = this.#change;
    const d = this.#balance.nest.diffusionPerHour * this.#hours;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const c = row * cols + col;
        change[c] = d * neighbourPull(values, c, col, row, cols, rows);
      }
    }
  }

  /** The evening out applied, and the bottom keeps to the deep soil. */
  #deepen(values: Float64Array): void {
    const { deep } = this.#balance.nest;
    const { nestCols: cols, nestRows: rows } = this.#layout;
    const change = this.#change;
    const deepKeep = Math.exp(-deep.perHour * this.#hours);
    for (let c = 0; c < values.length; c++) {
      let m = (values[c] ?? 0) + (change[c] ?? 0);
      if (c >= (rows - 1) * cols) m = deep.value + (m - deep.value) * deepKeep;
      values[c] = clamp01(m);
    }
  }
}

/** How much wetter cell `c`'s four neighbours are than it, summed. */
function neighbourPull(
  values: Float64Array,
  c: number,
  col: number,
  row: number,
  cols: number,
  rows: number,
): number {
  const m = values[c] ?? 0;
  let sum = 0;
  if (col > 0) sum += (values[c - 1] ?? 0) - m;
  if (col < cols - 1) sum += (values[c + 1] ?? 0) - m;
  if (row > 0) sum += (values[c - cols] ?? 0) - m;
  if (row < rows - 1) sum += (values[c + cols] ?? 0) - m;
  return sum;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
