import { Adjacency } from '../nav/Adjacency';
import { type NavGraph, STEP_DIAGONAL, STEP_STRAIGHT } from '../nav/NavGraph';
import type { BigForest } from './BigForest';
import { forestNormal } from './forestGround';
import type { GroundObstacle } from './SurfaceNav';

// biome-ignore format: a table
const OFFSETS = Int8Array.of(1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1);
/** A cell no way reaches (yet): its component. */
const NO_COMPONENT = -1;

/**
 * One 20 m forest region's fine grid (M7-02c2c2): square cells of `cellMm` over one region,
 * 8 neighbours each, blocked where a trunk, a log, a bush or a stone stands, and at the
 * forest's edge. One graph is lent to region after region (`load`); its arrays are made once,
 * so a load allocates nothing. Its connected parts (`componentOf`) say which cells a way joins.
 */
export class FineForestNav implements NavGraph {
  readonly cellCount: number;
  readonly side: number;
  readonly cellMm: number;
  readonly adjacency: Adjacency;
  readonly cellCost = null;
  /** An ant walks straight within a cell to its stop, as on the coarse grid. */
  readonly open = true;
  /** The forest region it holds now, or −1. */
  region = -1;
  #version = 0;
  /** The region's corner (mm). */
  #x0 = 0;
  #z0 = 0;
  readonly #forest: BigForest;
  readonly #clearanceMm: number;
  readonly #blocked: Uint8Array;
  readonly #component: Int16Array;
  readonly #queue: Int32Array;

  constructor(forest: BigForest, cellMm: number, clearanceMm: number) {
    this.#forest = forest;
    this.#clearanceMm = clearanceMm;
    this.cellMm = cellMm;
    this.side = Math.round(forest.blueprint.regionMm / cellMm);
    this.cellCount = this.side * this.side;
    this.#blocked = new Uint8Array(this.cellCount).fill(1);
    this.#component = new Int16Array(this.cellCount).fill(NO_COMPONENT);
    this.#queue = new Int32Array(this.cellCount);
    const deltas: number[] = [];
    const costs: number[] = [];
    for (let k = 0; k < 8; k++) {
      deltas.push((OFFSETS[k * 2] ?? 0) + this.side * (OFFSETS[k * 2 + 1] ?? 0));
      costs.push(k < 4 ? STEP_STRAIGHT : STEP_DIAGONAL);
    }
    this.adjacency = new Adjacency(this.cellCount, deltas, costs);
  }

  get version(): number {
    return this.#version;
  }

  /**
   * Lays the grid over forest region `region`, whose corner is (x0, z0): what stands there
   * (`obstacles`, all of the forest's; those beyond the region are skipped) blocks its cells.
   */
  load(region: number, x0: number, z0: number, obstacles: readonly GroundObstacle[]): void {
    this.region = region;
    this.#x0 = x0;
    this.#z0 = z0;
    this.#version++;
    this.#blockEdge();
    const size = this.side * this.cellMm;
    for (const o of obstacles) {
      const r = o.radius + this.#clearanceMm;
      if (o.x + r < x0 || o.x - r > x0 + size || o.z + r < z0 || o.z - r > z0 + size) continue;
      this.#blockCircle(o.x, o.z, r);
    }
    const masks = this.adjacency.masks;
    for (let cell = 0; cell < this.cellCount; cell++) {
      masks[cell] = this.#blocked[cell] === 0 ? this.#mask(cell) : 0;
    }
    this.#label();
  }

  /** Lets the region go: every cell blocked, no way anywhere. */
  unload(): void {
    this.region = -1;
    this.#version++;
    this.#blocked.fill(1);
    this.adjacency.masks.fill(0);
    this.#component.fill(NO_COMPONENT);
  }

  /** Free cells, except beyond the forest's walkable edge (the coarse grid's outer ring). */
  #blockEdge(): void {
    const limit = this.#forest.halfMm - this.#forest.blueprint.coarseCellMm;
    for (let j = 0; j < this.side; j++) {
      for (let i = 0; i < this.side; i++) {
        const out = Math.abs(this.#x(i)) > limit || Math.abs(this.#z(j)) > limit;
        this.#blocked[i + j * this.side] = out ? 1 : 0;
      }
    }
  }

  #blockCircle(x: number, z: number, r: number): void {
    const lo = this.#index(x - r, this.#x0);
    const hi = this.#index(x + r, this.#x0);
    const loZ = this.#index(z - r, this.#z0);
    const hiZ = this.#index(z + r, this.#z0);
    for (let j = loZ; j <= hiZ; j++) {
      for (let i = lo; i <= hi; i++) {
        if (Math.hypot(this.#x(i) - x, this.#z(j) - z) < r) this.#blocked[i + j * this.side] = 1;
      }
    }
  }

  #mask(cell: number): number {
    const side = this.side;
    const i = cell % side;
    const j = (cell - i) / side;
    let mask = 0;
    for (let k = 0; k < 8; k++) {
      const ni = i + (OFFSETS[k * 2] ?? 0);
      const nj = j + (OFFSETS[k * 2 + 1] ?? 0);
      if (ni < 0 || nj < 0 || ni >= side || nj >= side) continue;
      if (this.#blocked[ni + nj * side] !== 0) continue;
      if (k >= 4 && (this.#blocked[ni + j * side] !== 0 || this.#blocked[i + nj * side] !== 0)) {
        continue;
      }
      mask |= 1 << k;
    }
    return mask;
  }

  /** Numbers the connected parts of the free cells, by flood fill. */
  #label(): void {
    this.#component.fill(NO_COMPONENT);
    let next = 0;
    for (let start = 0; start < this.cellCount; start++) {
      if (this.#blocked[start] !== 0 || this.#component[start] !== NO_COMPONENT) continue;
      this.#fill(start, next);
      next = Math.min(next + 1, 0x7fff);
    }
  }

  /** Gives part `part` to every cell a way joins to `start`. */
  #fill(start: number, part: number): void {
    const component = this.#component;
    const { masks, deltas } = this.adjacency;
    component[start] = part;
    this.#queue[0] = start;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const cell = this.#queue[head++] ?? 0;
      let mask = masks[cell] ?? 0;
      while (mask !== 0) {
        const low = mask & -mask;
        mask ^= low;
        const n = cell + (deltas[31 - Math.clz32(low)] ?? 0);
        if (component[n] !== NO_COMPONENT) continue;
        component[n] = part;
        this.#queue[tail++] = n;
      }
    }
  }

  /** The connected part `cell` belongs to, or −1 for a blocked cell. */
  componentOf(cell: number): number {
    return this.#component[cell] ?? NO_COMPONENT;
  }

  /** Whether (x, z) lies on this region. */
  holds(x: number, z: number): boolean {
    const size = this.side * this.cellMm;
    return x >= this.#x0 && x < this.#x0 + size && z >= this.#z0 && z < this.#z0 + size;
  }

  /** The cell under (x, z), clamped to the region. */
  cellAt(x: number, z: number): number {
    return this.#index(x, this.#x0) + this.#index(z, this.#z0) * this.side;
  }

  /** The free cell nearest to (x, z) within `radius` cells, or −1. */
  nearestWalkable(x: number, z: number, radius: number): number {
    const hi = this.#index(x, this.#x0);
    const hj = this.#index(z, this.#z0);
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let dj = -radius; dj <= radius; dj++) {
      for (let di = -radius; di <= radius; di++) {
        const i = hi + di;
        const j = hj + dj;
        if (i < 0 || j < 0 || i >= this.side || j >= this.side) continue;
        const distance = di * di + dj * dj;
        if (this.#blocked[i + j * this.side] === 0 && distance < bestDistance) {
          best = i + j * this.side;
          bestDistance = distance;
        }
      }
    }
    return best;
  }

  isWalkable(cell: number): boolean {
    return this.#blocked[cell] === 0;
  }

  neighbors(cell: number, outCells: Int32Array, outCosts: Uint8Array): number {
    return this.adjacency.read(cell, outCells, outCosts);
  }

  anchor(cell: number, out: Float32Array, offset: number): void {
    const x = this.#x(cell % this.side);
    const z = this.#z(Math.floor(cell / this.side));
    out[offset] = x;
    out[offset + 1] = this.#forest.heightAt(x, z);
    out[offset + 2] = z;
    forestNormal(this.#forest, x, z, out, offset + 3);
  }

  lineOfSight(from: number, to: number): boolean {
    const side = this.side;
    const ax = this.#x(from % side);
    const az = this.#z(Math.floor(from / side));
    const bx = this.#x(to % side);
    const bz = this.#z(Math.floor(to / side));
    const steps = Math.ceil((Math.hypot(bx - ax, bz - az) / this.cellMm) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (this.#blocked[this.cellAt(ax + (bx - ax) * t, az + (bz - az) * t)] !== 0) return false;
    }
    return true;
  }

  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): boolean {
    const x = pos[offset] ?? 0;
    const z = pos[offset + 2] ?? 0;
    pos[offset + 1] = this.#forest.heightAt(x, z);
    forestNormal(this.#forest, x, z, up, upOffset);
    return true;
  }

  #index(at: number, origin: number): number {
    return Math.max(0, Math.min(this.side - 1, Math.floor((at - origin) / this.cellMm)));
  }

  #x(i: number): number {
    return this.#x0 + (i + 0.5) * this.cellMm;
  }

  #z(j: number): number {
    return this.#z0 + (j + 0.5) * this.cellMm;
  }
}
