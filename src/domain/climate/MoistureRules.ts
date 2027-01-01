import { STAGE_EGG, STAGE_LARVA } from '../colony/Brood';
import { MS_PER_HOUR } from '../core/units';
import { CHAMBER_PURPOSES, type ChamberPurpose, type Zone } from '../world/Zone';
import { Moisture } from './Moisture';
import { MoistureField } from './MoistureField';
import { GroundMoistureStep, NestMoistureStep } from './moistureSteps';
import type { SnowBalance } from './SnowCover';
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
  /** The snow on the ground (M4-01b); none where it is not given. */
  readonly snow?: SnowBalance;
  /** Rain running in at the open entrance (MS-07); none where it is not given. */
  readonly inflow?: {
    readonly perHour: number;
    readonly reachVoxels: number;
    readonly shaftRows: number;
    /** A cloudburst's (M5-03a): faster, and into deeper chambers. */
    readonly burst?: { readonly perHour: number; readonly reachVoxels: number };
  };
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
  /** The nest field's square, and the slice's depth (voxels): where a zone's cells lie. */
  readonly cellVoxels: number;
  readonly depthVoxels: number;
  /** The nest cells of each purpose's chambers; they grow as chambers are dug (M3-02). */
  readonly chambers: Record<ChamberPurpose, Int32Array>;
  /** The nest cells of each zone, by Zone.id (M2-02: the young lie in one or another). */
  readonly zones: Int32Array[];
  /**
   * The nest cells rain runs into at the open entrance (MS-07): the shaft's top and the
   * chambers whose middle lies no deeper than `inflowReach` voxels; they grow as chambers are dug.
   */
  inflow: Int32Array;
  readonly inflowReach: number;
  /** The same for a cloudburst's water (M5-03a). */
  burst: Int32Array;
  readonly burstReach: number;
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

/**
 * Where the moisture fields lie. The surface field covers the garden in `cellMm` squares;
 * the nest field covers the slice in squares of `cellVoxels`, and the slice runs along the
 * garden's x axis under the entrance, so a nest column draws its rain from the surface cell
 * straight above it.
 */
export function moistureLayout(
  ground: MoistureGround,
  slice: MoistureSlice,
  zones: readonly Zone[],
  balance: MoistureBalance,
): MoistureLayout {
  const { cellMm } = balance.surface;
  const surfaceCols = Math.max(1, Math.ceil((2 * ground.halfMm) / cellMm));
  const step = balance.nest.cellVoxels;
  const nestCols = Math.max(1, Math.ceil(slice.widthVoxels / step));
  const nestRows = Math.max(1, Math.ceil(slice.depthVoxels / step));
  const above = new Int32Array(nestCols);
  for (let col = 0; col < nestCols; col++) {
    const x = ground.entrance.x + ((col + 0.5) * step - slice.entranceXVoxel) * slice.voxelMm;
    above[col] = surfaceCell(x, ground.entrance.z, ground.halfMm, cellMm, surfaceCols);
  }
  const layout: MoistureLayout = {
    surfaceCols,
    surfaceRows: surfaceCols,
    shelter: surfaceShelter(ground, balance, surfaceCols),
    nestCols,
    nestRows,
    above,
    cellVoxels: step,
    depthVoxels: slice.depthVoxels,
    chambers: {
      brood: new Int32Array(0),
      store: new Int32Array(0),
      wintering: new Int32Array(0),
      treasury: new Int32Array(0),
      rest: new Int32Array(0),
      queen: new Int32Array(0),
      waste: new Int32Array(0),
    },
    zones: [],
    inflow: shaftCells(slice.entranceXVoxel, balance, nestCols),
    inflowReach: balance.inflow?.reachVoxels ?? -1,
    burst: shaftCells(slice.entranceXVoxel, balance, nestCols),
    burstReach: balance.inflow?.burst?.reachVoxels ?? balance.inflow?.reachVoxels ?? -1,
  };
  for (const zone of zones) addZoneCells(layout, zone);
  return layout;
}

/** Per surface cell, what keeps the rain off it: the lawn, stones and leaves. */
function surfaceShelter(ground: MoistureGround, balance: MoistureBalance, cols: number) {
  const { cellMm, shelter: cover } = balance.surface;
  const shelter = new Float64Array(cols * cols);
  for (let row = 0; row < cols; row++) {
    for (let col = 0; col < cols; col++) {
      const x = -ground.halfMm + (col + 0.5) * cellMm;
      const z = -ground.halfMm + (row + 0.5) * cellMm;
      shelter[row * cols + col] = coverAt(ground, cover, x, z);
    }
  }
  return shelter;
}

/** What keeps the rain off ground point (x, z): the lawn, a stone or a leaf over it. */
function coverAt(
  ground: MoistureGround,
  cover: MoistureBalance['surface']['shelter'],
  x: number,
  z: number,
): number {
  let s = cover.lawn * Math.max(0, Math.min(1, ground.lawn(x, z)));
  for (const o of ground.obstacles) {
    if (Math.hypot(x - o.x, z - o.z) < o.radius) s = Math.max(s, cover.stone);
  }
  for (const leaf of ground.leaves) {
    if (Math.hypot(x - leaf.x, z - leaf.z) < ground.leafRadiusMm * leaf.scale) {
      s = Math.max(s, cover.leaf);
    }
  }
  return s;
}

const FOUNDING_USES = ['brood', 'store'] as const;

/**
 * Puts zone's soil (its chamber and a cell of wall around it) into the layout: its own cells
 * by Zone.id, and its purpose's. The nest's first zones, and every chamber dug (M3-02).
 */
export function addZoneCells(layout: MoistureLayout, zone: Zone): void {
  const step = layout.cellVoxels;
  const cells: number[] = [];
  for (let row = 0; row < layout.nestRows; row++) {
    for (let col = 0; col < layout.nestCols; col++) {
      // Rows go down from the ground; a zone's grid y grows upwards.
      const dx = ((col + 0.5) * step - zone.x) / (zone.radiusX + step);
      const dy = ((row + 0.5) * step - (layout.depthVoxels - 1 - zone.y)) / (zone.radiusY + step);
      if (dx * dx + dy * dy <= 1) cells.push(row * layout.nestCols + col);
    }
  }
  while (layout.zones.length < zone.id) layout.zones.push(new Int32Array(0));
  layout.zones[zone.id] = Int32Array.from(cells);
  addToPurpose(layout, zone);
  const depth = layout.depthVoxels - 1 - zone.y;
  if (depth <= layout.burstReach) {
    layout.burst = Int32Array.from(new Set([...layout.burst, ...cells]));
  }
  if (depth <= layout.inflowReach) {
    layout.inflow = Int32Array.from(new Set([...layout.inflow, ...cells]));
  }
}

/** Zone's own cells join its purpose's. */
function addToPurpose({ chambers, zones }: MoistureLayout, zone: Zone): void {
  const cells = zones[zone.id] ?? [];
  // The founding chamber (M3-04) is the young's and the stores' alike.
  for (const purpose of zone.purpose === 'founding' ? FOUNDING_USES : [zone.purpose]) {
    chambers[purpose] = Int32Array.from([...chambers[purpose], ...cells]);
  }
}

/** The cells of every purpose anew, once a chamber has become another kind (M8-23). */
export function regroupChambers(layout: MoistureLayout, zones: readonly Zone[]): void {
  for (const purpose of CHAMBER_PURPOSES) layout.chambers[purpose] = new Int32Array(0);
  for (const zone of zones) addToPurpose(layout, zone);
}

/** Rain runs in at the second entrance too (M8-04), its shaft at column `xVoxel`. */
export function addShaftCells(
  layout: MoistureLayout,
  xVoxel: number,
  balance: MoistureBalance,
): void {
  const cells = shaftCells(xVoxel, balance, layout.nestCols);
  layout.inflow = Int32Array.from(new Set([...layout.inflow, ...cells]));
  layout.burst = Int32Array.from(new Set([...layout.burst, ...cells]));
}

/** The cells of an entrance shaft's top rows (MS-07). */
function shaftCells(xVoxel: number, balance: MoistureBalance, cols: number): Int32Array {
  const rows = balance.inflow?.shaftRows ?? 0;
  const col = Math.min(cols - 1, Math.floor(xVoxel / balance.nest.cellVoxels));
  return Int32Array.from({ length: rows }, (_, row) => row * cols + col);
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
  readonly #ground: GroundMoistureStep;
  readonly #nest: NestMoistureStep;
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
    this.#ground = new GroundMoistureStep(balance, layout.shelter, this.#hours);
    this.#nest = new NestMoistureStep(balance, layout, cells, this.#hours);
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
   * (the queen's). `drying`: the share of its dryness they feel, their chambers kept moist
   * (M5-04, the humid chamber). Allocates nothing.
   */
  nursery(moisture: Moisture, young: YoungPlaces, home: number, drying = 1): number {
    return 1 - (1 - this.#nursery(moisture, young, home)) * drying;
  }

  #nursery(moisture: Moisture, young: YoungPlaces, home: number): number {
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

  /**
   * One slot with `weather`; with the entrance `open`, rain runs in at it too and soaks the
   * shaft and the shallow chambers (MS-07); a cloudburst's (`burst`) the deeper ones too. The
   * rampart keeps `keptOut` of it off (M8-03).
   */
  advance(moisture: Moisture, weather: WeatherKind, open = true, burst = false, keptOut = 0): void {
    this.#ground.advance(moisture.surface.values, weather);
    if (open && weather === 'rain') this.#runIn(moisture.nest.values, burst, 1 - keptOut);
    this.#nest.advance(moisture.nest.values, moisture.surface.values, weather);
  }

  #runIn(values: Float64Array, burst: boolean, share: number): void {
    const { inflow } = this.#balance;
    const perHour = (burst ? inflow?.burst?.perHour : undefined) ?? inflow?.perHour ?? 0;
    const keep = Math.exp(-perHour * share * this.#hours);
    const cells = burst ? this.#layout.burst : this.#layout.inflow;
    for (const c of cells) values[c] = 1 - (1 - (values[c] ?? 0)) * keep;
  }
}
