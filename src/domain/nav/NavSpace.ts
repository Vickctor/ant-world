import type { VoxelGridView } from '../soil/VoxelGrid';
import { Adjacency } from './Adjacency';
import { type NavGraph, STEP_DIAGONAL, STEP_STRAIGHT } from './NavGraph';

/** The 18-neighbourhood: 6 faces, then 12 edges (dx, dy, dz). */
// biome-ignore format: a table
const OFFSETS = Int8Array.of(
  1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1,
  1, 1, 0, 1, -1, 0, -1, 1, 0, -1, -1, 0,
  1, 0, 1, 1, 0, -1, -1, 0, 1, -1, 0, -1,
  0, 1, 1, 0, 1, -1, 0, -1, 1, 0, -1, -1,
);
const FACES = 6;
const NEIGHBOURS = 18;

/**
 * Walkable space in a voxel habitat (docs/ARCHITECTURE.md "Navigáció"): an air voxel with
 * soil on at least one face is a cell an ant can stand in, on the floor, a wall or the
 * ceiling. Its anchor is the point on that soil and the up direction away from it, so ants
 * walk on every surface without physics.
 *
 * Only soil inside the grid counts: the cut face and the slice's back are no surface. The
 * flags and neighbour masks follow the voxels through the change log, updated only around
 * the changes; anchors are computed when asked.
 */
export class NavSpace implements NavGraph {
  readonly cellCount: number;
  readonly adjacency: Adjacency;
  /** Every cell costs only its step. */
  readonly cellCost = null;
  readonly #grid: VoxelGridView;
  readonly #walkable: Uint8Array;
  /** Scratch: the changed box (x0, y0, z0, x1, y1, z1) in `sync`. */
  readonly #box = new Int32Array(6);
  /** Scratch: the unnormalised up direction in `anchor`. */
  readonly #up = new Float64Array(3);
  #cursor: number;
  #version = 0;
  #walkableCount = 0;

  constructor(grid: VoxelGridView) {
    this.#grid = grid;
    this.cellCount = grid.cellCount;
    this.#walkable = new Uint8Array(grid.cellCount);
    const { sx, sy } = grid;
    const deltas: number[] = [];
    const costs: number[] = [];
    for (let k = 0; k < NEIGHBOURS; k++) {
      const dx = OFFSETS[k * 3] ?? 0;
      const dy = OFFSETS[k * 3 + 1] ?? 0;
      const dz = OFFSETS[k * 3 + 2] ?? 0;
      deltas.push(dx + sx * (dy + sy * dz));
      costs.push(k < FACES ? STEP_STRAIGHT : STEP_DIAGONAL);
    }
    this.adjacency = new Adjacency(grid.cellCount, deltas, costs);
    this.#cursor = grid.changes.sequence;
    this.#update(0, 0, 0, grid.sx - 1, grid.sy - 1, grid.sz - 1);
  }

  get version(): number {
    return this.#version;
  }

  get walkableCount(): number {
    return this.#walkableCount;
  }

  isWalkable(cell: number): boolean {
    return this.#walkable[cell] === 1;
  }

  /**
   * Brings walkability and neighbours up to date with the voxels; returns whether anything
   * changed. Only the box around the changed voxels is recomputed: walkability one voxel
   * around it, neighbour masks two (a mask depends on its neighbours' walkability).
   */
  sync(): boolean {
    const grid = this.#grid;
    const changes = grid.changes;
    const end = changes.sequence;
    if (end === this.#cursor) {
      return false;
    }
    if (changes.lost(this.#cursor)) {
      this.#update(0, 0, 0, grid.sx - 1, grid.sy - 1, grid.sz - 1);
    } else {
      const box = this.#box;
      this.#changedBox(end);
      this.#update(box[0] ?? 0, box[1] ?? 0, box[2] ?? 0, box[3] ?? 0, box[4] ?? 0, box[5] ?? 0);
    }
    this.#cursor = end;
    this.#version++;
    return true;
  }

  /** The box around the voxels changed from the cursor to `end`, into `#box`. */
  #changedBox(end: number): void {
    const grid = this.#grid;
    const changes = grid.changes;
    const { sx, sy, sz } = grid;
    let x0 = sx;
    let y0 = sy;
    let z0 = sz;
    let x1 = -1;
    let y1 = -1;
    let z1 = -1;
    for (let s = this.#cursor; s < end; s++) {
      const cell = changes.cellAt(s);
      const x = cell % sx;
      const y = Math.floor(cell / sx) % sy;
      const z = Math.floor(cell / (sx * sy));
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (z < z0) z0 = z;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      if (z > z1) z1 = z;
    }
    const box = this.#box;
    box[0] = x0;
    box[1] = y0;
    box[2] = z0;
    box[3] = x1;
    box[4] = y1;
    box[5] = z1;
  }

  neighbors(cell: number, outCells: Int32Array, outCosts: Uint8Array): number {
    return this.adjacency.read(cell, outCells, outCosts);
  }

  /** Recomputes walkability around the box (x0…x1, y0…y1, z0…z1), then the masks. */
  #update(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { sx, sy, sz } = this.#grid;
    const ax = Math.max(0, x0 - 1);
    const ay = Math.max(0, y0 - 1);
    const az = Math.max(0, z0 - 1);
    const bx = Math.min(sx - 1, x1 + 1);
    const by = Math.min(sy - 1, y1 + 1);
    const bz = Math.min(sz - 1, z1 + 1);
    this.#refreshBox(ax, ay, az, bx, by, bz);
    const cx = Math.max(0, x0 - 2);
    const cy = Math.max(0, y0 - 2);
    const cz = Math.max(0, z0 - 2);
    const dx = Math.min(sx - 1, x1 + 2);
    const dy = Math.min(sy - 1, y1 + 2);
    const dz = Math.min(sz - 1, z1 + 2);
    this.#maskBox(cx, cy, cz, dx, dy, dz);
  }

  /** Recomputes walkability inside the box (x0…x1, y0…y1, z0…z1), already clamped. */
  #refreshBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { sx, sy } = this.#grid;
    for (let z = z0; z <= z1; z++) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          this.#refresh(x + sx * (y + sy * z), x, y, z);
        }
      }
    }
  }

  /** Recomputes the neighbour masks inside the box (x0…x1, y0…y1, z0…z1), already clamped. */
  #maskBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { sx, sy } = this.#grid;
    const masks = this.adjacency.masks;
    for (let z = z0; z <= z1; z++) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const cell = x + sx * (y + sy * z);
          masks[cell] = this.#walkable[cell] === 1 ? this.#mask(cell, x, y, z) : 0;
        }
      }
    }
  }

  /** Which of the 18 directions lead to a walkable neighbour, as bits. */
  #mask(cell: number, x: number, y: number, z: number): number {
    const grid = this.#grid;
    const { sx, sy, sz } = grid;
    let mask = 0;
    for (let k = 0; k < NEIGHBOURS; k++) {
      const dx = OFFSETS[k * 3] ?? 0;
      const dy = OFFSETS[k * 3 + 1] ?? 0;
      const dz = OFFSETS[k * 3 + 2] ?? 0;
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (!inside(sx, sy, sz, nx, ny, nz)) continue;
      if (this.#walkable[nx + sx * (ny + sy * nz)] !== 1) continue;
      if (k >= FACES && this.#edgeBlocked(cell, dx, dy, dz)) continue;
      mask |= 1 << k;
    }
    return mask >>> 0;
  }

  /** Around an edge, not through it: one of the two cells between must be air. */
  #edgeBlocked(cell: number, dx: number, dy: number, dz: number): boolean {
    const grid = this.#grid;
    const { sx, sy } = grid;
    const a = dx === 0 || grid.isSolid(cell + dx);
    const b = dy === 0 || grid.isSolid(cell + sx * dy);
    const c = dz === 0 || grid.isSolid(cell + sx * sy * dz);
    return a && b && c;
  }

  /** The surface point: the voxel centre moved half a voxel against the up direction. */
  anchor(cell: number, out: Float32Array, offset: number): void {
    const { sx, sy, voxelMm } = this.#grid;
    const x = cell % sx;
    const y = Math.floor(cell / sx) % sy;
    const z = Math.floor(cell / (sx * sy));
    const up = this.#up;
    this.#awayFromSoil(x, y, z);
    let ux = up[0] ?? 0;
    let uy = up[1] ?? 0;
    let uz = up[2] ?? 0;
    let length = Math.hypot(ux, uy, uz);
    if (length < 1e-6) {
      // Soil on opposite faces only (a one-voxel gap): stand on the floor if there is one.
      ux = 0;
      uy = 1;
      uz = 0;
      length = 1;
    }
    ux /= length;
    uy /= length;
    uz /= length;
    const half = voxelMm * 0.5;
    out[offset] = (x + 0.5) * voxelMm - ux * half;
    out[offset + 1] = (y + 0.5) * voxelMm - uy * half;
    out[offset + 2] = (z + 0.5) * voxelMm - uz * half;
    out[offset + 3] = ux;
    out[offset + 4] = uy;
    out[offset + 5] = uz;
  }

  /**
   * The sum of the directions from the soil around (x, y, z) towards it, each weighted by
   * one over its length, into `#up` (not normalised).
   */
  #awayFromSoil(x: number, y: number, z: number): void {
    const grid = this.#grid;
    const { sx, sy, sz } = grid;
    let ux = 0;
    let uy = 0;
    let uz = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          if (!inside(sx, sy, sz, nx, ny, nz)) continue;
          if (!grid.isSolid(nx + sx * (ny + sy * nz))) continue;
          const weight = 1 / Math.hypot(dx, dy, dz);
          ux -= dx * weight;
          uy -= dy * weight;
          uz -= dz * weight;
        }
      }
    }
    const up = this.#up;
    up[0] = ux;
    up[1] = uy;
    up[2] = uz;
  }

  /** No straight shortcuts in the slice: tunnels bend every few voxels. */
  lineOfSight(from: number, to: number): boolean {
    return from === to;
  }

  conform(): boolean {
    return false;
  }

  /** The walkable cell nearest to (x, y, z) within `radius` voxels, or −1. */
  nearestWalkable(x: number, y: number, z: number, radius: number): number {
    const { sx, sy, sz } = this.#grid;
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          if (!inside(sx, sy, sz, nx, ny, nz)) continue;
          const cell = nx + sx * (ny + sy * nz);
          const distance = dx * dx + dy * dy + dz * dz;
          if (this.#walkable[cell] === 1 && distance < bestDistance) {
            best = cell;
            bestDistance = distance;
          }
        }
      }
    }
    return best;
  }

  /**
   * The walkable cell on the floor straight below (x, y, z): goes down through air until the
   * cell below is soil. −1 if (x, y, z) is soil or the column has no floor in the grid.
   */
  floorBelow(x: number, y: number, z: number): number {
    const grid = this.#grid;
    const { sx, sy, sz } = grid;
    if (x < 0 || z < 0 || x >= sx || z >= sz || y < 0 || y >= sy) return -1;
    for (let yy = y; yy > 0; yy--) {
      const cell = x + sx * (yy + sy * z);
      if (grid.isSolid(cell)) return -1;
      if (grid.isSolid(cell - sx)) return this.#walkable[cell] === 1 ? cell : -1;
    }
    return -1;
  }

  #refresh(cell: number, x: number, y: number, z: number): void {
    const grid = this.#grid;
    const { sx, sy, sz } = grid;
    let walkable = 0;
    if (!grid.isSolid(cell)) {
      for (let k = 0; k < FACES; k++) {
        const nx = x + (OFFSETS[k * 3] ?? 0);
        const ny = y + (OFFSETS[k * 3 + 1] ?? 0);
        const nz = z + (OFFSETS[k * 3 + 2] ?? 0);
        if (nx < 0 || ny < 0 || nz < 0 || nx >= sx || ny >= sy || nz >= sz) continue;
        if (grid.isSolid(nx + sx * (ny + sy * nz))) {
          walkable = 1;
          break;
        }
      }
    }
    const before = this.#walkable[cell] ?? 0;
    if (before !== walkable) {
      this.#walkable[cell] = walkable;
      this.#walkableCount += walkable - before;
    }
  }
}

/** Whether (x, y, z) lies inside a grid of sx × sy × sz voxels. */
function inside(sx: number, sy: number, sz: number, x: number, y: number, z: number): boolean {
  return x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz;
}
