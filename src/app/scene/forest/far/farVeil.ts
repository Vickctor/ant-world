import type { SightInfo } from '@application/gardenInfo';
import { DETAIL_PAST, DETAIL_UNSEEN } from '@domain/world/ForestRegions';
import type { ForestVeilField } from '@view3d/gfx/ForestVeil';

/** The 2 m forest inside the big one, in regions: `first` … `last` along both sides. */
export interface InnerRegions {
  readonly first: number;
  readonly last: number;
}

/**
 * The veil's field from what the colony sees (M7-02c3), into `out`. The 2 m forest has its
 * own, finer veil; its regions take that one's mean, so the two meet without a step.
 */
export function veilField(sight: SightInfo, inner: InnerRegions, out: ForestVeilField): void {
  const { far } = sight;
  if (!far) return;
  for (let k = 0; k < far.levels.length; k++) {
    const level = far.levels[k];
    out.lit[k] = level === DETAIL_UNSEEN ? 0 : 1;
    out.faint[k] = level === DETAIL_PAST ? 1 : 0;
  }
  const across = inner.last - inner.first + 1;
  const squares = Math.floor(sight.side / across);
  for (let j = 0; j < across; j++) {
    for (let i = 0; i < across; i++) {
      const clear = meanOf(sight.clear, sight.side, i * squares, j * squares, squares);
      out.faint[(inner.first + j) * far.side + inner.first + i] = 1 - clear;
    }
  }
}

/** The mean of the `size × size` squares from (col, row). */
function meanOf(field: Float32Array, side: number, col: number, row: number, size: number): number {
  let sum = 0;
  for (let j = row; j < row + size; j++) {
    for (let i = col; i < col + size; i++) sum += field[j * side + i] ?? 0;
  }
  return sum / Math.max(1, size * size);
}
