import type { Rng } from '../../core/Rng';
import type { DigSite } from '../brain/Digging';
import type { WorldOps } from '../WorldOps';
import type { AwayStep, Spot } from './AwayStep';
import type { AwayTrips } from './AwayTrips';

/** The nest's soil as the diggers walk it (the nest grid, voxels of `voxelMm`). */
export interface DigWays {
  readonly sx: number;
  readonly sy: number;
  readonly voxelMm: number;
  /** The column the entrance shaft leaves the top at (voxels). */
  readonly entranceX: number;
  /** How much longer the ways through the nest are than straight down and across. */
  readonly detour: number;
}

export interface AwayDiggingParts {
  readonly ops: WorldOps;
  readonly trips: AwayTrips;
  readonly site: DigSite;
  readonly ways: DigWays;
  /** The cells round the entrance the walking diggers drop their pellets on, as places (mm). */
  readonly mound: readonly Spot[];
  /** The second entrance (M8-04), its column and its own mound cells; null until it is dug. */
  second?(): { readonly xVoxel: number; readonly mound: readonly Spot[] } | null;
  /** Where a pellet goes with no mound cell to drop it on (mm). */
  readonly entrance: Spot;
  /** The game's `npc` stream, the one the walking diggers draw their mound cell from. */
  readonly rng: Rng;
  /** What the walking ants dig against this model (tools/calibrate.ts). */
  readonly efficiency: number;
}

/**
 * Digging while the colony is away (M3-03, ADR-0076; the owner's choices of 2026-12-17): as
 * many pellets as the diggers carry out in the step (diggers × time ÷ trip), taken from the
 * same front as live, best first, spread over as many of its voxels as there are diggers, as
 * the walking ones each take a voxel nobody else is at. Each pellet drops on a mound cell
 * drawn as a walking digger draws it, so the nest and the mound grow as they would live.
 * What is less than a pellet waits for the next step. In rain or with the entrance sealed
 * nobody goes out, so nobody digs (the crew plan).
 */
export class AwayDigging {
  readonly #parts: AwayDiggingParts;
  /** The share of a pellet carried over to the next step. */
  #owed = 0;
  /** Which of the front's voxels the next pellet comes from. */
  #turn = 0;

  constructor(parts: AwayDiggingParts) {
    this.#parts = parts;
  }

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.#owed = 0;
    this.#turn = 0;
  }

  /** `busy` diggers for the step; returns the pellets they carried out. */
  dig(step: AwayStep, busy: number): number {
    const { site, trips, efficiency } = this.#parts;
    if (!(busy > 0) || site.frontCount === 0) {
      this.#owed = 0;
      return 0;
    }
    const tripMs = trips.digMs(this.#wayMm(site.front(0)), step.pace);
    this.#owed += (busy * step.dtMs * efficiency) / tripMs;
    const width = Math.max(1, Math.round(busy));
    let pellets = 0;
    let misses = 0;
    while (this.#owed >= 1) {
      const count = site.frontCount;
      if (count === 0 || misses >= count) break;
      const cell = site.front(this.#turn++ % Math.min(width, count));
      const mm3 = this.#parts.ops.dig(cell);
      if (!(mm3 > 0)) {
        misses++;
        continue;
      }
      misses = 0;
      this.#drop(mm3, cell);
      this.#owed -= 1;
      pellets++;
    }
    // A mark dug out: the rest waits for the next one, as the walking diggers go home; soil
    // that would not come away is not owed either.
    if (site.frontCount === 0) this.#owed = 0;
    else this.#owed = Math.min(this.#owed, 1);
    return pellets;
  }

  /** The way from voxel `cell` of the front up and across to the entrance (mm). */
  #wayMm(cell: number): number {
    const { sx, sy, voxelMm, entranceX, detour } = this.#parts.ways;
    if (cell < 0) return 0;
    const x = cell % sx;
    const y = Math.floor(cell / sx) % sy;
    const down = (sy - 0.5 - y) * voxelMm;
    const second = this.#secondBy(x)?.xVoxel;
    const across = Math.abs(x - (second ?? entranceX)) * voxelMm;
    return (down + across) * detour;
  }

  /** The second entrance, when column `x` lies nearer to it than to the first. */
  #secondBy(x: number) {
    const second = this.#parts.second?.() ?? null;
    if (!second) return null;
    const { entranceX } = this.#parts.ways;
    return Math.abs(x - second.xVoxel) < Math.abs(x - entranceX) ? second : null;
  }

  /** A pellet on the mound, where a walking digger would have dropped it. */
  #drop(mm3: number, cell: number): void {
    const { rng, ops, entrance, ways } = this.#parts;
    const mound = this.#secondBy(cell % ways.sx)?.mound ?? this.#parts.mound;
    const spot = (mound.length > 0 ? mound[rng.int(mound.length)] : null) ?? entrance;
    ops.deposit(mm3, spot.x, spot.z);
  }
}
