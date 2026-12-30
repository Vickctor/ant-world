import { FOOD_BALANCE } from '@content/balance/food';
import { FOOD_MODELS } from '@content/foodModels';
import { FOOD_OUTLINES, OUTLINE_SIZES } from '@content/foodOutlines.gen';
import type { FoodItem, FoodKind } from './FoodItem';

/**
 * Where a piece of food is for an ant at its foot (M8-19): the edge of what is drawn there, not
 * a circle. The garden draws the piece at `drawnSize`, turned by its yaw, so both agree however
 * much of it is left. Allocates nothing.
 */

const TURN = 2 * Math.PI;

/** How large a piece is drawn (times its model): its own size, less what the ants took. */
export function drawnSize(item: Pick<FoodItem, 'scale' | 'leftShare'>): number {
  return item.scale * Math.max(FOOD_BALANCE.leastDrawn, Math.cbrt(item.leftShare));
}

/**
 * How far from its middle (mm) the piece reaches, at an ant's height, towards `angle` of the
 * garden (from +x to +z); 0 where there is nothing of it on that side.
 */
export function rimAt(item: FoodItem, angle: number): number {
  const size = drawnSize(item);
  const rows = outlineOf(item.kind);
  const up = rowAbove(size);
  const [above, below] = [rows[up] ?? NO_ROW, rows[Math.max(0, up - 1)] ?? NO_ROW];
  // A piece turned by its yaw turns the other way round in (x, z).
  const local = angle + item.yaw;
  const t = shareBetween(size, up);
  return size * (reach(below, local) * (1 - t) + reach(above, local) * t);
}

/** The farthest it reaches in any direction (mm). */
export function widestRim(item: FoodItem): number {
  const size = drawnSize(item);
  let widest = 0;
  for (const mm of outlineOf(item.kind)[rowAbove(size)] ?? NO_ROW) widest = Math.max(widest, mm);
  return widest * size;
}

type Row = readonly number[];
const NO_ROW: Row = [];

function outlineOf(kind: FoodKind): readonly Row[] {
  return FOOD_OUTLINES[FOOD_MODELS[kind]];
}

/** The first measured size not below `size`; the last one for anything larger. */
function rowAbove(size: number): number {
  let row = 0;
  while (row < OUTLINE_SIZES.length - 1 && (OUTLINE_SIZES[row] ?? 0) < size) row++;
  return row;
}

/** Where `size` lies between the measured size before `row` and that of `row`, 0 … 1. */
function shareBetween(size: number, row: number): number {
  const to = OUTLINE_SIZES[row] ?? 1;
  const from = OUTLINE_SIZES[row - 1] ?? to;
  return to > from ? Math.min(1, Math.max(0, (size - from) / (to - from))) : 1;
}

function reach(row: Row, angle: number): number {
  const at = ((((angle % TURN) + TURN) % TURN) / TURN) * row.length;
  const k = Math.floor(at);
  const a = row[k % row.length] ?? 0;
  const b = row[(k + 1) % row.length] ?? 0;
  return a + (b - a) * (at - k);
}
