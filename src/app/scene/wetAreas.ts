import { MOISTURE_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { GroundWetArea } from '@view3d/garden/TerrainView';
import type { SoilWetArea } from '@view3d/soil/SoilView';

/**
 * Where the moisture fields lie (M1-09), as the model lays them (`moistureLayout`): the
 * garden in squares of `surface.cellMm`, the nest slice in squares of `nest.cellVoxels`.
 */
export function groundWetArea(sizeMm: number): GroundWetArea {
  const cols = Math.max(1, Math.ceil(sizeMm / MOISTURE_BALANCE.surface.cellMm));
  return { halfMm: sizeMm / 2, cols, rows: cols, start: MOISTURE_BALANCE.surface.start };
}

export function soilWetArea(): SoilWetArea {
  const step = MOISTURE_BALANCE.nest.cellVoxels;
  const cols = Math.max(1, Math.ceil(NEST_SLICE.widthVoxels / step));
  const rows = Math.max(1, Math.ceil(NEST_SLICE.depthVoxels / step));
  const cellMm = step * NEST_SLICE.voxelMm;
  return {
    widthMm: cols * cellMm,
    depthMm: rows * cellMm,
    cols,
    rows,
    start: MOISTURE_BALANCE.nest.start,
  };
}
