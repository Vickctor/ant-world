import { Adjacency } from '../nav/Adjacency';
import { type NavGraph, STEP_DIAGONAL, STEP_STRAIGHT } from '../nav/NavGraph';
import type { SurfaceTerrain } from './SurfaceTerrain';

/** Ground the ants walk around (a stone, a plant's foot), as a circle (mm). */
export interface GroundObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

// biome-ignore format: a table
const OFFSETS = Int8Array.of(1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1);

/**
 * The surface's navigation grid (docs/ARCHITECTURE.md "Navigáció"): square cells over the
 * height field, 8 neighbours each, blocked where an obstacle stands and at the patch edge,
 * which works as an invisible fence. A cell's anchor is its centre on the ground with the
 * ground's normal; between cells ants follow the ground continuously (`conform`), and walk
 * straight where the line is clear.
 */
export class SurfaceNav implements NavGraph {
  readonly cellCount: number;
  readonly side: number;
  readonly cellMm: number;
  readonly adjacency: Adjacency;
  readonly #terrain: SurfaceTerrain;
  readonly #blocked: Uint8Array;
  readonly #half: number;
  #version = 0;

  /** `clearanceMm`: how far from an obstacle an ant's centre stays (half its width). */
  constructor(
    terrain: SurfaceTerrain,
    cellMm: number,
    obstacles: readonly GroundObstacle[],
    clearanceMm: number,
  ) {
    this.#terrain = terrain;
    this.side = Math.max(2, Math.round(terrain.sizeMm / cellMm));
    this.cellMm = terrain.sizeMm / this.side;
    this.#half = terrain.halfMm;
    this.cellCount = this.side * this.side;
    this.#blocked = new Uint8Array(this.cellCount);
    for (let j = 0; j < this.side; j++) {
      for (let i = 0; i < this.side; i++) {
        const x = this.#centre(i);
        const z = this.#centre(j);
        const edge = i === 0 || j === 0 || i === this.side - 1 || j === this.side - 1;
        const inside = obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + clearanceMm);
        this.#blocked[i + j * this.side] = edge || inside ? 1 : 0;
      }
    }
    const side = this.side;
    const deltas: number[] = [];
    const costs: number[] = [];
    for (let k = 0; k < 8; k++) {
      deltas.push((OFFSETS[k * 2] ?? 0) + side * (OFFSETS[k * 2 + 1] ?? 0));
      costs.push(k < 4 ? STEP_STRAIGHT : STEP_DIAGONAL);
    }
    this.adjacency = new Adjacency(this.cellCount, deltas, costs);
    for (let cell = 0; cell < this.cellCount; cell++) {
      this.adjacency.masks[cell] = this.#blocked[cell] === 0 ? this.#mask(cell) : 0;
    }
  }

  get version(): number {
    return this.#version;
  }

  get walkableCount(): number {
    let n = 0;
    for (let i = 0; i < this.cellCount; i++) {
      if (this.#blocked[i] === 0) n++;
    }
    return n;
  }

  /** The cell under (x, z), clamped to the patch. */
  cellAt(x: number, z: number): number {
    const i = Math.max(0, Math.min(this.side - 1, Math.floor((x + this.#half) / this.cellMm)));
    const j = Math.max(0, Math.min(this.side - 1, Math.floor((z + this.#half) / this.cellMm)));
    return i + j * this.side;
  }

  /** The walkable cell nearest to (x, z) within `radius` cells, or −1. */
  nearestWalkable(x: number, z: number, radius: number): number {
    const home = this.cellAt(x, z);
    const hi = home % this.side;
    const hj = Math.floor(home / this.side);
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let dj = -radius; dj <= radius; dj++) {
      for (let di = -radius; di <= radius; di++) {
        const i = hi + di;
        const j = hj + dj;
        if (i < 0 || j < 0 || i >= this.side || j >= this.side) continue;
        const cell = i + j * this.side;
        const distance = di * di + dj * dj;
        if (this.#blocked[cell] === 0 && distance < bestDistance) {
          best = cell;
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

  /** Which of the 8 directions lead to a free neighbour, as bits. */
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
      // Diagonals only where both straight cells are free: no squeezing past a corner.
      if (k >= 4 && (this.#blocked[ni + j * side] !== 0 || this.#blocked[i + nj * side] !== 0)) {
        continue;
      }
      mask |= 1 << k;
    }
    return mask;
  }

  anchor(cell: number, out: Float32Array, offset: number): void {
    const x = this.#centre(cell % this.side);
    const z = this.#centre(Math.floor(cell / this.side));
    out[offset] = x;
    out[offset + 1] = this.#terrain.heightAt(x, z);
    out[offset + 2] = z;
    this.#terrain.normalAt(x, z, out, offset + 3);
  }

  /** Samples the straight line every half cell: every cell it crosses must be free. */
  lineOfSight(from: number, to: number): boolean {
    const side = this.side;
    const ax = this.#centre(from % side);
    const az = this.#centre(Math.floor(from / side));
    const bx = this.#centre(to % side);
    const bz = this.#centre(Math.floor(to / side));
    const steps = Math.ceil((Math.hypot(bx - ax, bz - az) / this.cellMm) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (this.#blocked[this.cellAt(ax + (bx - ax) * t, az + (bz - az) * t)] !== 0) {
        return false;
      }
    }
    return true;
  }

  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): boolean {
    const x = pos[offset] ?? 0;
    const z = pos[offset + 2] ?? 0;
    pos[offset + 1] = this.#terrain.heightAt(x, z);
    this.#terrain.normalAt(x, z, up, upOffset);
    return true;
  }

  #centre(index: number): number {
    return -this.#half + (index + 0.5) * this.cellMm;
  }
}
