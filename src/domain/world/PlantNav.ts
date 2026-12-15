import { Adjacency } from '../nav/Adjacency';
import { ANCHOR_FLOATS, type NavGraph, STEP_STRAIGHT } from '../nav/NavGraph';
import type { PlantStem } from './PlantStem';

/** Lanes side by side on the way up: across a leaf, or around the stalk. */
export const PLANT_LANES = 4;
/** Row spacing along the way (mm). */
const ROW_MM = 3;
/** Lane spacing across a flat part (mm). */
const LANE_MM = 0.8;
/** The first row on the stalk stands this far up from where it begins (mm). */
const STALK_ROW_OFFSET_MM = 0.5;

// Up the way, down, to the next lane, to the previous one; around the stalk's seam.
const UP = 0;
const DOWN = 1;
const NEXT = 2;
const PREVIOUS = 3;
const WRAP_NEXT = 4;
const WRAP_PREVIOUS = 5;

/**
 * A plant's navigation graph (M1-07, docs/ARCHITECTURE.md "Navigáció"): rows of cells up the
 * plant's way (`PlantStem`), four lanes each: side by side across the ground and the leaf,
 * around the stalk (two on the leaf's side, two behind). Its first cell is joined to the
 * garden's ground by a portal, so the pathfinder walks ants up and down like anywhere else.
 * Between cells ants keep to the plant's surface (`conform`); on the stalk their up points
 * away from it, so they climb it as they walk a wall.
 */
export class PlantNav implements NavGraph {
  readonly cellCount: number;
  readonly version = 0;
  readonly adjacency: Adjacency;
  /** Every cell costs only its step. */
  readonly cellCost = null;
  readonly stem: PlantStem;
  readonly rows: number;
  /** Where the way up starts: the cell the portal from the ground leads to. */
  readonly footCell: number;
  /** Cells beside the aphids, where the ants tend them. */
  readonly aphidCells: readonly number[];
  readonly #anchors: Float32Array;

  constructor(stem: PlantStem) {
    this.stem = stem;
    const along = rowPositions(stem);
    this.rows = along.length;
    this.cellCount = this.rows * PLANT_LANES;
    this.#anchors = new Float32Array(this.cellCount * ANCHOR_FLOATS);
    const aphids = this.#placeAnchors(along);
    if (aphids.length === 0) throw new RangeError('The plant has no room for aphids');
    this.aphidCells = aphids;
    this.footCell = Math.floor(PLANT_LANES / 2);

    const deltas = [PLANT_LANES, -PLANT_LANES, 1, -1, -(PLANT_LANES - 1), PLANT_LANES - 1];
    this.adjacency = new Adjacency(
      this.cellCount,
      deltas,
      deltas.map(() => STEP_STRAIGHT),
    );
    for (let row = 0; row < this.rows; row++) {
      const stalk = stem.onStalk(along[row] ?? 0);
      for (let lane = 0; lane < PLANT_LANES; lane++) {
        this.adjacency.masks[row * PLANT_LANES + lane] = laneMask(row, this.rows, lane, stalk);
      }
    }
  }

  /** Every cell's anchor on the plant's surface; returns the cells beside the aphids. */
  #placeAnchors(along: readonly number[]): number[] {
    const stem = this.stem;
    const aphids: number[] = [];
    for (let row = 0; row < this.rows; row++) {
      const s = along[row] ?? 0;
      const stalk = stem.onStalk(s);
      for (let lane = 0; lane < PLANT_LANES; lane++) {
        const middle = lane - (PLANT_LANES - 1) / 2;
        const across = stalk ? (middle * Math.PI * 2) / PLANT_LANES : middle * LANE_MM;
        const cell = row * PLANT_LANES + lane;
        stem.surfacePoint(s, across, this.#anchors, cell * ANCHOR_FLOATS);
        if (stalk && s >= stem.aphidsFromMm && s <= stem.aphidsToMm) aphids.push(cell);
      }
    }
    return aphids;
  }

  isWalkable(cell: number): boolean {
    return cell >= 0 && cell < this.cellCount;
  }

  neighbors(cell: number, outCells: Int32Array, outCosts: Uint8Array): number {
    return this.adjacency.read(cell, outCells, outCosts);
  }

  anchor(cell: number, out: Float32Array, offset: number): void {
    const o = cell * ANCHOR_FLOATS;
    for (let k = 0; k < ANCHOR_FLOATS; k++) out[offset + k] = this.#anchors[o + k] ?? 0;
  }

  /** Ants on a plant look one cell ahead only, so any neighbour is in sight. */
  lineOfSight(_from: number, _to: number): boolean {
    return true;
  }

  conform(pos: Float32Array, offset: number, up: Float32Array, upOffset: number): boolean {
    this.stem.conform(pos, offset, up, upOffset);
    return true;
  }

  /** The row of `cell`, 0 at the foot. */
  rowOf(cell: number): number {
    return Math.floor(cell / PLANT_LANES);
  }
}

/** Distance along the plant of each cell row (mm), from the foot. */
function rowPositions(stem: PlantStem): number[] {
  const along: number[] = [];
  for (let s = 0; s < stem.stalkStartMm; s += ROW_MM) along.push(s);
  for (let s = stem.stalkStartMm + STALK_ROW_OFFSET_MM; s <= stem.lengthMm; s += ROW_MM) {
    along.push(s);
  }
  return along;
}

/** The open directions of the cell at (`row`, `lane`) among `rows` rows. */
function laneMask(row: number, rows: number, lane: number, stalk: boolean): number {
  let mask = 0;
  if (row < rows - 1) mask |= 1 << UP;
  if (row > 0) mask |= 1 << DOWN;
  if (lane < PLANT_LANES - 1) mask |= 1 << NEXT;
  if (lane > 0) mask |= 1 << PREVIOUS;
  // Around the stalk the last lane meets the first.
  if (stalk && lane === PLANT_LANES - 1) mask |= 1 << WRAP_NEXT;
  if (stalk && lane === 0) mask |= 1 << WRAP_PREVIOUS;
  return mask;
}
