import type { Adjacency } from '../nav/Adjacency';
import type { NavGraph } from '../nav/NavGraph';
import { gridAdjacency, nearestFree, openWays } from '../nav/squareGrid';
import type { BigForest } from './BigForest';
import { forestNormal, forestObstacles } from './forestGround';
import type { GroundObstacle } from './SurfaceNav';

/**
 * The 20 m forest's coarse navigation grid (M7-02c2, ADR-0095): square cells of
 * `coarseCellMm` over the whole forest, 8 neighbours each, the fine 2 m forest in the middle
 * left out (its own fine grid walks it; portals join the two at its edges). Blocked where a
 * trunk, a log, a bush or a stone stands, and at the forest's edge.
 *
 * A way out of the fine forest (`exits`, M7-02c2c2) opens one cell just inside its edge, so
 * an ant steps between the two grids where their cells meet, without a jump.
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

  constructor(
    forest: BigForest,
    clearanceMm: number,
    exits: readonly { readonly x: number; readonly z: number }[] = [],
  ) {
    this.#forest = forest;
    this.#half = forest.halfMm;
    this.cellMm = forest.blueprint.coarseCellMm;
    this.side = Math.round(forest.blueprint.sizeMm / this.cellMm);
    this.cellCount = this.side * this.side;
    this.#blocked = new Uint8Array(this.cellCount);
    this.#blockInnerAndEdge();
    for (const o of forestObstacles(forest)) this.#blockCircle(o, clearanceMm);
    for (const exit of exits) this.#blocked[this.cellAt(exit.x, exit.z)] = 0;
    this.adjacency = gridAdjacency(this.side);
    openWays(this.adjacency, this.#blocked, this.side);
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

  /** The cell under (x, z), clamped to the forest. */
  cellAt(x: number, z: number): number {
    return this.#index(x) + this.#index(z) * this.side;
  }

  /** The walkable cell nearest to (x, z) within `radius` cells, or −1. */
  nearestWalkable(x: number, z: number, radius: number): number {
    return nearestFree(this.#blocked, this.side, this.cellAt(x, z), radius);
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
    forestNormal(this.#forest, x, z, out, offset);
  }

  #index(at: number): number {
    return Math.max(0, Math.min(this.side - 1, Math.floor((at + this.#half) / this.cellMm)));
  }

  #centre(index: number): number {
    return -this.#half + (index + 0.5) * this.cellMm;
  }
}
