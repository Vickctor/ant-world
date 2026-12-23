import { Adjacency } from '../nav/Adjacency';
import { MAX_CELL_COST, type NavGraph, STEP_DIAGONAL, STEP_STRAIGHT } from '../nav/NavGraph';
import type { MarkData } from './MarkRegistry';
import type { SurfaceTerrain } from './SurfaceTerrain';

/** Ground the ants walk around (a stone, a plant's foot), as a circle (mm). */
export interface GroundObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** How the pheromone trails lie on the grid (content/balance/directives.ts, MS-06). */
export interface TrailGround {
  readonly halfWidthMm: number;
  readonly offTrailStepCost: number;
}

/** A trail's line: x, z, x, z … (mm); on the grid only once it is laid. */
export interface TrailLine {
  readonly slot: number;
  readonly laid: boolean;
  readonly points: readonly number[];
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
  /** What stepping onto a cell adds: the avoid marks (M1-08), being off the trails (MS-06). */
  readonly cellCost: Uint8Array;
  readonly #terrain: SurfaceTerrain;
  readonly #blocked: Uint8Array;
  readonly #half: number;
  readonly #trails: TrailGround | null;
  /** The slot of the trail over each cell; 0: none. */
  readonly #trail: Uint8Array;
  #anyTrail = false;
  #version = 0;

  /** `clearanceMm`: how far from an obstacle an ant's centre stays (half its width). */
  constructor(
    terrain: SurfaceTerrain,
    cellMm: number,
    obstacles: readonly GroundObstacle[],
    clearanceMm: number,
    trails: TrailGround | null = null,
  ) {
    this.#terrain = terrain;
    this.side = Math.max(2, Math.round(terrain.sizeMm / cellMm));
    this.cellMm = terrain.sizeMm / this.side;
    this.#half = terrain.halfMm;
    this.cellCount = this.side * this.side;
    this.#blocked = new Uint8Array(this.cellCount);
    this.cellCost = new Uint8Array(this.cellCount);
    this.#trails = trails;
    this.#trail = new Uint8Array(this.cellCount);
    this.#markBlocked(obstacles, clearanceMm);
    this.adjacency = this.#buildAdjacency();
  }

  /** Blocks the patch edge and every cell whose centre is within an obstacle's reach. */
  #markBlocked(obstacles: readonly GroundObstacle[], clearanceMm: number): void {
    const { side } = this;
    for (let k = 0; k < side; k++) {
      this.#blocked[k] = 1;
      this.#blocked[k + (side - 1) * side] = 1;
      this.#blocked[k * side] = 1;
      this.#blocked[side - 1 + k * side] = 1;
    }
    for (const o of obstacles) this.#blockCircle(o.x, o.z, o.radius + clearanceMm);
  }

  /** Blocks the cells whose centre is nearer to (x, z) than `reach`. */
  #blockCircle(x: number, z: number, reach: number): void {
    const lo = this.cellAt(x - reach, z - reach);
    const hi = this.cellAt(x + reach, z + reach);
    for (let j = Math.floor(lo / this.side); j <= Math.floor(hi / this.side); j++) {
      for (let i = lo % this.side; i <= hi % this.side; i++) {
        if (Math.hypot(this.#centre(i) - x, this.#centre(j) - z) < reach) {
          this.#blocked[i + j * this.side] = 1;
        }
      }
    }
  }

  /** The 8-neighbour adjacency with every walkable cell's open directions. */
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

  /** The slot of the trail over `cell`, or 0 (MS-06). */
  trailAt(cell: number): number {
    return this.#trail[cell] ?? 0;
  }

  /** Takes over the laid trails (MS-06); `setAvoided` then draws the ways. */
  setTrails(trails: readonly TrailLine[]): void {
    this.#trail.fill(0);
    this.#anyTrail = false;
    const half = this.#trails?.halfWidthMm ?? 0;
    for (const { slot, laid, points } of trails) {
      if (!laid || half <= 0) continue;
      this.#anyTrail = true;
      for (let k = 2; k < points.length; k += 2) this.#drawTrail(slot, points, k, half);
    }
  }

  /** The cells within `half` mm of the line from the point before `k` to the one at `k`. */
  #drawTrail(slot: number, points: readonly number[], k: number, half: number): void {
    const [ax = 0, az = 0, bx = 0, bz = 0] = points.slice(k - 2, k + 2);
    const lo = this.cellAt(Math.min(ax, bx) - half, Math.min(az, bz) - half);
    const hi = this.cellAt(Math.max(ax, bx) + half, Math.max(az, bz) + half);
    const length2 = (bx - ax) ** 2 + (bz - az) ** 2;
    for (let j = Math.floor(lo / this.side); j <= Math.floor(hi / this.side); j++) {
      for (let i = lo % this.side; i <= hi % this.side; i++) {
        const x = this.#centre(i) - ax;
        const z = this.#centre(j) - az;
        const along = length2 > 0 ? (x * (bx - ax) + z * (bz - az)) / length2 : 0;
        const t = Math.max(0, Math.min(1, along));
        if (Math.hypot(x - (bx - ax) * t, z - (bz - az) * t) > half) continue;
        this.#trail[i + j * this.side] = slot;
      }
    }
  }

  /**
   * Puts `cost` (at most `MAX_CELL_COST`) on every cell whose centre lies in an avoid mark,
   * nothing on the others: the ants' ways go round the marks (M1-08, ADR-0026). While there is
   * a trail, a little on those off it too: the ways follow the trails (MS-06).
   */
  setAvoided(marks: readonly MarkData[], cost: number): void {
    const costs = this.cellCost;
    this.#drawOffTrails(costs);
    const value = Math.max(0, Math.min(MAX_CELL_COST, Math.round(cost)));
    for (const mark of marks) {
      if (mark.kind !== 'avoid') continue;
      const r = mark.radiusMm;
      const lo = this.cellAt(mark.x - r, mark.z - r);
      const hi = this.cellAt(mark.x + r, mark.z + r);
      for (let j = Math.floor(lo / this.side); j <= Math.floor(hi / this.side); j++) {
        for (let i = lo % this.side; i <= hi % this.side; i++) {
          const dx = this.#centre(i) - mark.x;
          const dz = this.#centre(j) - mark.z;
          if (dx * dx + dz * dz < r * r) costs[i + j * this.side] = value;
        }
      }
    }
    this.#version++;
  }

  #drawOffTrails(costs: Uint8Array): void {
    const off = this.#anyTrail ? (this.#trails?.offTrailStepCost ?? 0) : 0;
    for (let cell = 0; cell < costs.length; cell++) costs[cell] = this.#trail[cell] === 0 ? off : 0;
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

  /**
   * Samples the straight line every half cell: every cell it crosses must be free, and cost no
   * more than the one it starts on (no short cuts through an avoid mark, but out of one).
   */
  lineOfSight(from: number, to: number): boolean {
    return this.#clear(from, to, this.cellCost[from] ?? 0);
  }

  /** The same, for those the colony's avoid marks mean nothing to (the insects, MS-08). */
  clearLine(from: number, to: number): boolean {
    return this.#clear(from, to, MAX_CELL_COST);
  }

  /** The middle of `cell` (mm). */
  centreOf(cell: number): { readonly x: number; readonly z: number } {
    return {
      x: this.#centre(cell % this.side),
      z: this.#centre(Math.floor(cell / this.side)),
    };
  }

  #clear(from: number, to: number, most: number): boolean {
    const side = this.side;
    const ax = this.#centre(from % side);
    const az = this.#centre(Math.floor(from / side));
    const bx = this.#centre(to % side);
    const bz = this.#centre(Math.floor(to / side));
    const steps = Math.ceil((Math.hypot(bx - ax, bz - az) / this.cellMm) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const cell = this.cellAt(ax + (bx - ax) * t, az + (bz - az) * t);
      if (this.#blocked[cell] !== 0 || (this.cellCost[cell] ?? 0) > most) return false;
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
