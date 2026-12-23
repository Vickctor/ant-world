import type { VoxelGridView } from '../soil/VoxelGrid';
import { keepsStores, type Zone } from '../world/Zone';

/** The middle of chamber `zone`, low over its floor, in the nest's own mm. */
export function zoneFloorPoint(
  zone: Zone,
  { voxelMm, sz }: Pick<VoxelGridView, 'voxelMm' | 'sz'>,
): readonly [number, number, number] {
  const y = (zone.y - zone.radiusY * 0.6 + 0.5) * voxelMm;
  return [(zone.x + 0.5) * voxelMm, y, (sz * voxelMm) / 2];
}

/** The store chamber nearest to (x, y) mm, or null. */
export function nearestStore(
  zones: readonly Zone[],
  voxelMm: number,
  x: number,
  y: number,
): Zone | null {
  let best: Zone | null = null;
  let bestMm = Number.POSITIVE_INFINITY;
  for (const zone of zones) {
    if (!keepsStores(zone)) continue;
    const away = Math.hypot(zone.x * voxelMm - x, zone.y * voxelMm - y);
    if (away >= bestMm) continue;
    best = zone;
    bestMm = away;
  }
  return best;
}
