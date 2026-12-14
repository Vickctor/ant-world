import { STAGE_EGG, STAGE_LARVA } from '../colony/Brood';
import type { ChamberPurpose, Zone } from '../world/Zone';
import { Moisture } from './Moisture';
import { MoistureField } from './MoistureField';
import { WEATHER_KINDS, type WeatherKind } from './Weather';

/** The moisture's numbers (content/balance/weather.ts). */
export interface MoistureBalance {
  readonly slotMs: number;
  readonly backlogSlots: number;
  readonly surface: {
    readonly cellMm: number;
    readonly start: number;
    readonly rainPerHour: number;
    readonly evaporationPerHour: Readonly<Record<WeatherKind, number>>;
    readonly shelter: { readonly stone: number; readonly leaf: number; readonly lawn: number };
    readonly shelterSlowsDrying: number;
  };
  readonly nest: {
    readonly cellVoxels: number;
    readonly start: number;
    readonly infiltrationPerHour: number;
    readonly fieldCapacity: number;
    readonly percolationPerHour: number;
    readonly diffusionPerHour: number;
    readonly deep: { readonly value: number; readonly perHour: number };
    readonly topDrying: number;
  };
  readonly chambers: { readonly dry: number; readonly moist: number };
}

/** Where the fields lie: worked out once from the garden and the nest (`moistureLayout`). */
export interface MoistureLayout {
  readonly surfaceCols: number;
  readonly surfaceRows: number;
  /** Per surface cell, 0 (open) … 1: what keeps rain off it. */
  readonly shelter: Float64Array;
  readonly nestCols: number;
  readonly nestRows: number;
  /** Per nest column, the surface cell above it. */
  readonly above: Int32Array;
  /** The nest cells of each chamber. */
  readonly chambers: Readonly<Record<ChamberPurpose, Int32Array>>;
  /** The nest cells of each zone, by Zone.id (M2-02: the young lie in one or another). */
  readonly zones: readonly Int32Array[];
}

/** Where the young lie (the brood, M2-02): how many of a stage in a zone, and their sites. */
export interface YoungPlaces {
  countIn(stage: number, zone: number): number;
  siteOf(stage: number): number;
}

/** What `moistureLayout` needs of the garden. */
export interface MoistureGround {
  readonly halfMm: number;
  lawn(x: number, z: number): number;
  readonly obstacles: readonly {
    readonly x: number;
    readonly z: number;
    readonly radius: number;
  }[];
  readonly leaves: readonly { readonly x: number; readonly z: number; readonly scale: number }[];
  /** A fallen leaf at scale 1 covers about this radius (mm). */
  readonly leafRadiusMm: number;
  readonly entrance: { readonly x: number; readonly z: number };
}

/** What `moistureLayout` needs of the nest slice (voxels). */
export interface MoistureSlice {
  readonly voxelMm: number;
  readonly widthVoxels: number;
  readonly depthVoxels: number;
  readonly entranceXVoxel: number;
}

const MS_PER_HOUR = 3_600_000;

/**
 * Where the moisture fields lie. The surface field covers the garden in `cellMm` squares;
 * the nest field covers the slice in squares of `cellVoxels`, and the slice runs along the
 * garden's x axis under the entrance, so a nest column draws its rain from the surface cell
 * straight above it.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
export function moistureLayout(
  ground: MoistureGround,
  slice: MoistureSlice,
  zones: readonly Zone[],
  balance: MoistureBalance,
): MoistureLayout {
  const { cellMm, shelter: cover } = balance.surface;
  const surfaceCols = Math.max(1, Math.ceil((2 * ground.halfMm) / cellMm));
  const shelter = new Float64Array(surfaceCols * surfaceCols);
  for (let row = 0; row < surfaceCols; row++) {
    for (let col = 0; col < surfaceCols; col++) {
      const x = -ground.halfMm + (col + 0.5) * cellMm;
      const z = -ground.halfMm + (row + 0.5) * cellMm;
      let s = cover.lawn * Math.max(0, Math.min(1, ground.lawn(x, z)));
      for (const o of ground.obstacles) {
        if (Math.hypot(x - o.x, z - o.z) < o.radius) s = Math.max(s, cover.stone);
      }
      for (const leaf of ground.leaves) {
        if (Math.hypot(x - leaf.x, z - leaf.z) < ground.leafRadiusMm * leaf.scale) {
          s = Math.max(s, cover.leaf);
        }
      }
      shelter[row * surfaceCols + col] = s;
    }
  }
  const step = balance.nest.cellVoxels;
  const nestCols = Math.max(1, Math.ceil(slice.widthVoxels / step));
  const nestRows = Math.max(1, Math.ceil(slice.depthVoxels / step));
  const above = new Int32Array(nestCols);
  for (let col = 0; col < nestCols; col++) {
    const x = ground.entrance.x + ((col + 0.5) * step - slice.entranceXVoxel) * slice.voxelMm;
    above[col] = surfaceCell(x, ground.entrance.z, ground.halfMm, cellMm, surfaceCols);
  }
  const chambers = { brood: [] as number[], store: [] as number[], wintering: [] as number[] };
  const perZone: number[][] = zones.map(() => []);
  for (let row = 0; row < nestRows; row++) {
    for (let col = 0; col < nestCols; col++) {
      const x = (col + 0.5) * step;
      // Rows go down from the ground; a zone's grid y grows upwards.
      const depth = (row + 0.5) * step;
      for (const zone of zones) {
        // The chamber's soil: its walls, a cell around it.
        const dx = (x - zone.x) / (zone.radiusX + step);
        const dy = (depth - (slice.depthVoxels - 1 - zone.y)) / (zone.radiusY + step);
        if (dx * dx + dy * dy <= 1) {
          chambers[zone.purpose].push(row * nestCols + col);
          perZone[zone.id]?.push(row * nestCols + col);
        }
      }
    }
  }
  return {
    surfaceCols,
    surfaceRows: surfaceCols,
    shelter,
    nestCols,
    nestRows,
    above,
    chambers: {
      brood: Int32Array.from(chambers.brood),
      store: Int32Array.from(chambers.store),
      wintering: Int32Array.from(chambers.wintering),
    },
    zones: perZone.map((cells) => Int32Array.from(cells)),
  };
}

function surfaceCell(x: number, z: number, half: number, cellMm: number, cols: number): number {
  const col = Math.max(0, Math.min(cols - 1, Math.floor((x + half) / cellMm)));
  const row = Math.max(0, Math.min(cols - 1, Math.floor((z + half) / cellMm)));
  return row * cols + col;
}

/**
 * How the soil's moisture changes in one slot of the garden's time (M1-09, ADR-0027):
 * - the ground: rain soaks it (less under stones, leaves and grass), and it dries at the
 *   weather's rate;
 * - the nest: the top row draws water from the wetter ground above it, water above field
 *   capacity drains down, every cell evens out with its neighbours, the bottom keeps to the
 *   deep soil's moisture, and the top dries a little with the ground.
 *
 * The weather is constant within a slot, and the slots are always the same, so live play and
 * a long step give the same fields. Allocates nothing per slot.
 */
export class MoistureRules {
  readonly #balance: MoistureBalance;
  readonly #layout: MoistureLayout;
  readonly #flux: Float64Array;
  readonly #change: Float64Array;
  readonly #hours: number;

  constructor(balance: MoistureBalance, layout: MoistureLayout) {
    const { diffusionPerHour } = balance.nest;
    this.#hours = balance.slotMs / MS_PER_HOUR;
    if (!(4 * diffusionPerHour * this.#hours < 1)) {
      throw new RangeError('The nest moisture would not stay stable in one slot');
    }
    for (const kind of WEATHER_KINDS) {
      if (!(balance.surface.evaporationPerHour[kind] >= 0)) {
        throw new RangeError(`Bad drying rate for ${kind}`);
      }
    }
    this.#balance = balance;
    this.#layout = layout;
    const cells = layout.nestCols * layout.nestRows;
    this.#flux = new Float64Array(cells);
    this.#change = new Float64Array(cells);
  }

  get layout(): MoistureLayout {
    return this.#layout;
  }

  /** A new game's moisture: the balance's starting values everywhere. */
  fresh(): Moisture {
    const l = this.#layout;
    const { surface, nest } = this.#balance;
    return new Moisture(
      new MoistureField(l.surfaceCols, l.surfaceRows, surface.start),
      new MoistureField(l.nestCols, l.nestRows, nest.start),
    );
  }

  /** Whether `moisture`'s fields fit this layout (a save from another garden does not). */
  fits(moisture: Moisture): boolean {
    const l = this.#layout;
    return (
      moisture.surface.cols === l.surfaceCols &&
      moisture.surface.rows === l.surfaceRows &&
      moisture.nest.cols === l.nestCols &&
      moisture.nest.rows === l.nestRows
    );
  }

  /** The mean moisture of the soil of every chamber kept for `purpose`. */
  chamber(moisture: Moisture, purpose: ChamberPurpose): number {
    return moisture.nest.mean(this.#layout.chambers[purpose], this.#balance.nest.start);
  }

  /** The mean moisture of one zone's soil (Zone.id, M2-02). */
  zone(moisture: Moisture, zone: number): number {
    const cells = this.#layout.zones[zone];
    return cells ? moisture.nest.mean(cells, this.#balance.nest.start) : this.#balance.nest.start;
  }

  /**
   * The moisture the colony's eggs and larvae feel (M2-02): their chambers' moisture, weighed
   * by how many lie in each; with none, that of the chamber the larvae belong in, or `home`
   * (the queen's). Allocates nothing.
   */
  nursery(moisture: Moisture, young: YoungPlaces, home: number): number {
    const zones = this.#layout.zones;
    let sum = 0;
    let count = 0;
    for (let z = 0; z < zones.length; z++) {
      const n = young.countIn(STAGE_EGG, z) + young.countIn(STAGE_LARVA, z);
      if (n > 0) {
        sum += n * this.zone(moisture, z);
        count += n;
      }
    }
    if (count > 0) return sum / count;
    const site = young.siteOf(STAGE_LARVA);
    return this.zone(moisture, site >= 0 ? site : home);
  }

  /** One slot with `weather`. */
  advance(moisture: Moisture, weather: WeatherKind): void {
    this.#surface(moisture.surface.values, weather);
    this.#nest(moisture.nest.values, moisture.surface.values, weather);
  }

  #surface(values: Float64Array, weather: WeatherKind): void {
    const { rainPerHour, evaporationPerHour, shelterSlowsDrying } = this.#balance.surface;
    const h = this.#hours;
    const shelter = this.#layout.shelter;
    const rain = weather === 'rain';
    const drying = evaporationPerHour[weather];
    for (let c = 0; c < values.length; c++) {
      const s = shelter[c] ?? 0;
      let m = values[c] ?? 0;
      if (rain) m = 1 - (1 - m) * Math.exp(-rainPerHour * (1 - s) * h);
      m *= Math.exp(-drying * (1 - shelterSlowsDrying * s) * h);
      values[c] = clamp01(m);
    }
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #nest(values: Float64Array, ground: Float64Array, weather: WeatherKind): void {
    const b = this.#balance.nest;
    const h = this.#hours;
    const { nestCols: cols, nestRows: rows, above } = this.#layout;
    const drying = this.#balance.surface.evaporationPerHour[weather] * b.topDrying;
    // The top row: water in from the wetter ground above, a little drying.
    const infiltration = 1 - Math.exp(-b.infiltrationPerHour * h);
    const topKeep = Math.exp(-drying * h);
    for (let col = 0; col < cols; col++) {
      const wetter = (ground[above[col] ?? 0] ?? 0) - (values[col] ?? 0);
      let m = values[col] ?? 0;
      if (wetter > 0) m += wetter * infiltration;
      values[col] = m * topKeep;
    }
    // Water above field capacity drains a row down; the bottom row's leaves the slice.
    const flux = this.#flux;
    const drain = 1 - Math.exp(-b.percolationPerHour * h);
    for (let c = 0; c < values.length; c++) {
      flux[c] = Math.max(0, (values[c] ?? 0) - b.fieldCapacity) * drain;
    }
    for (let c = 0; c < values.length; c++) {
      let m = (values[c] ?? 0) - (flux[c] ?? 0);
      if (c >= cols) m += flux[c - cols] ?? 0;
      values[c] = m;
    }
    // Every cell evens out with its four neighbours.
    const change = this.#change;
    const d = b.diffusionPerHour * h;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const c = row * cols + col;
        const m = values[c] ?? 0;
        let sum = 0;
        if (col > 0) sum += (values[c - 1] ?? 0) - m;
        if (col < cols - 1) sum += (values[c + 1] ?? 0) - m;
        if (row > 0) sum += (values[c - cols] ?? 0) - m;
        if (row < rows - 1) sum += (values[c + cols] ?? 0) - m;
        change[c] = d * sum;
      }
    }
    // The bottom keeps to the deep soil.
    const deepKeep = Math.exp(-b.deep.perHour * h);
    for (let c = 0; c < values.length; c++) {
      let m = (values[c] ?? 0) + (change[c] ?? 0);
      if (c >= (rows - 1) * cols) m = b.deep.value + (m - b.deep.value) * deepKeep;
      values[c] = clamp01(m);
    }
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
