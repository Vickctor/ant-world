import type { Locomotion } from '../../agents/Locomotion';
import type { Trail } from '../../trail/Trail';
import type { Trails } from '../../trail/Trails';
import { REGION_SURFACE } from '../../world/Region';

/** Which trail runs over a cell of the garden's grid: its slot, or 0 (`SurfaceNav`). */
export interface TrailCells {
  trailAt(cell: number): number;
}

/**
 * The trail ant `i` walks on now, or null (MS-06): on it every ant is faster, and one that
 * carries food home strengthens it. Allocates nothing.
 */
export function trailUnder(
  i: number,
  moves: Locomotion,
  cells: TrailCells,
  trails: Trails | null,
): Trail | null {
  if (!trails || trails.list.length === 0 || moves.region[i] !== REGION_SURFACE) return null;
  const slot = cells.trailAt(moves.cell[i] ?? 0);
  const trail = slot > 0 ? trails.bySlot(slot) : null;
  return trail?.laid ? trail : null;
}
