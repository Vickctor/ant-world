import { Adjacency } from '../nav/Adjacency';
import { type NavGraph, STEP_DIAGONAL, STEP_STRAIGHT } from '../nav/NavGraph';
import type { BigForest } from './BigForest';
import { logCircles } from './ForestLayout';
import type { GroundObstacle } from './SurfaceNav';

// biome-ignore format: a table
const OFFSETS = Int8Array.of(1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1);
/** Half the step the ground's slope is measured over (mm). */
const SLOPE_STEP_MM = 20;

/**
 * The 20 m forest's coarse navigation grid (M7-02c2, ADR-0095): square cells of
 * `coarseCellMm` over the whole forest, 8 neighbours each, the fine 2 m forest in the middle
 * left out (its own fine grid walks it; portals join the two at its edges). Blocked where a
 * trunk, a log, a bush or a stone stands, and at the forest's edge.
 */
export class CoarseForestNav implements NavGraph {
  readonly cellCount: number;
  readonly side: number;
  readonly cellMm: number;
  readonly adjacency: Adjacency;
  readonly cellCost = null;
  readonly version = 0;
  /** An ant walks straight within a cell to its stop (M7-02c2c1). */
  readonly open = true;
  readonly #forest: BigForest;
  readonly #half: number;
  readonly #blocked: Uint8Array;

  constructor(forest: BigForest, clearanceMm: number) {
    this.#forest = forest;
    this.#half = forest.halfMm;
    this.cellMm = forest.blueprint.coarseCellMm;
    this.side = Math.round(forest.blueprint.sizeMm / this.cellMm);
    this.cellCount = this.side * this.side;
    this.#blocked = new Uint8Array(this.cellCount);
    this.#blockInnerAndEdge();
    for (const o of obstaclesOf(forest)) this.#blockCircle(o, clearanceMm);
    this.adjacency = this.#buildAdjacency();
  }

  /** The fine forest's cells and the outermost ring. */
  #blockInnerAndEdge(): void {
    const inner = this.#forest.innerHalfMm;
    for (let j = 0; j < this.side; j++) {
      for (let i = 0; i < this.side; i++) {
        const edge = i === 0 || j === 0 || i === this.side - 1 || j === this.side - 1;
        const x = this.#centre(i);
        const z = this.#centre(j);
        const middle = Math.abs(x) < inner && Math.abs(z) < inner;
        if (edge || middle) this.#blocked[i + j * this.side] = 1;
      }
    }
  }

  /** Every cell whose centre is within the obstacle's reach. */
  #blockCircle(o: GroundObstacle, clearanceMm: number): void {
    const r = o.radius + clearanceMm;
    const lo = this.#index(o.x - r);
    const hi = this.#index(o.x + r);
    const loZ = this.#index(o.z - r);
    const hiZ = this.#index(o.z + r);
    for (let j = loZ; j <= hiZ; j++) {
      for (let i = lo; i <= hi; i++) {
        if (Math.hypot(this.#centre(i) - o.x, this.#centre(j) - o.z) < r) {
          this.#blocked[i + j * this.side] = 1;
        }
      }
    }
  }

  #buildAdjacency(): Adjacency {
    const side = this.side;
    const deltas: number[] = [];
    const costs: number[] = [];
    for (let k = 0; k < 8; k++) {
      deltas.push((OFFSETS[k * 2] ?? 0) + side * (OFFSETS[k * 2 + 1] ?? 0));
      costs.push(k < 4 ? STEP_STRAIGHT : STEP_DIAGONAL);
    }
    const adjacency = new Adjacency(this.cellCount, deltas, costs);
    for (let cell = 0; cell < this.cellCount; cell++) {
      adjacency.masks[cell] = this.#blocked[cell] === 0 ? this.#mask(cell) : 0;
    }
    return adjacency;
  }

  #mask(cell: number): number {
    const side = this.side;
    const i = cell % side;
    const j = Math.floor(cell / side);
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

  /** The cell under (x, z), clamped to the forest. */
  cellAt(x: number, z: number): number {
    return this.#index(x) + this.#index(z) * this.side;
  }

  /** The walkable cell nearest to (x, z) within `radius` cells, or −1. */
  nearestWalkable(x: number, z: number, radius: number): number {
    const hi = this.#index(x);
    const hj = this.#index(z);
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
    const x = this.#centre(cell % this.side);
    const z = this.#centre(Math.floor(cell / this.side));
    out[offset] = x;
    out[offset + 1] = this.#forest.heightAt(x, z);
    out[offset + 2] = z;
    this.#normal(x, z, out, offset + 3);
  }

  lineOfSight(from: number, to: number): boolean {
    const side = this.side;
    const ax = this.#centre(from % side);
    const az = this.#centre(Math.floor(from / side));
    const bx = this.#centre(to % side);
    const bz = this.#centre(Math.floor(to / side));
    const steps = Math.ceil((Math.hypot(bx - ax, bz - az) / this.cellMm) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (this.#blocked[this.cellAt(ax + (bx - ax) * t, az + (bz - az) * t)] !== 0) return false;
    }
    return true;
  }

  /** Whether nothing stands between two cells (an insect's straight walk, M7-02c2c1). */
  clearLine(from: number, to: number): boolean {
    return this.lineOfSight(from, to);
  }

  /** A cell's centre (mm). */
  centreOf(cell: number): { readonly x: number; readonly z: number } {
    return { x: this.#centre(cell % this.side), z: this.#centre(Math.floor(cell / this.side)) };
  }

  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): boolean {
    const x = pos[offset] ?? 0;
    const z = pos[offset + 2] ?? 0;
    pos[offset + 1] = this.#forest.heightAt(x, z);
    this.#normal(x, z, up, upOffset);
    return true;
  }

  #normal(x: number, z: number, out: Float32Array, offset: number): void {
    const e = SLOPE_STEP_MM;
    const f = this.#forest;
    const hx = (f.heightAt(x + e, z) - f.heightAt(x - e, z)) / (2 * e);
    const hz = (f.heightAt(x, z + e) - f.heightAt(x, z - e)) / (2 * e);
    const length = Math.hypot(hx, 1, hz);
    out[offset] = -hx / length;
    out[offset + 1] = 1 / length;
    out[offset + 2] = -hz / length;
  }

  #index(at: number): number {
    return Math.max(0, Math.min(this.side - 1, Math.floor((at + this.#half) / this.cellMm)));
  }

  #centre(index: number): number {
    return -this.#half + (index + 0.5) * this.cellMm;
  }
}

/** What the ants walk round: trunks, logs (as a row of circles), bushes and stones. */
function obstaclesOf(forest: BigForest): GroundObstacle[] {
  const { trees, logs, bushes, stones } = forest.layout;
  const out: GroundObstacle[] = [];
  for (const t of trees) out.push({ x: t.x, z: t.z, radius: t.radiusMm });
  for (const log of logs) out.push(...logCircles(log, forest.halfMm));
  for (const b of bushes) out.push({ x: b.x, z: b.z, radius: b.radiusMm * 0.8 });
  for (const s of stones) out.push({ x: s.x, z: s.z, radius: s.radiusMm });
  return out;
}
