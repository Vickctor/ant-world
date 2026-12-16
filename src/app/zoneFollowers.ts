import { LABOR_BALANCE } from '@content/balance/labor';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { addZoneCells, type MoistureRules } from '@domain/climate/MoistureRules';
import { NestArchitect } from '@domain/nest/NestArchitect';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { NestZones } from '@domain/world/NestZones';
import type { Zone } from '@domain/world/Zone';

/** A brood chamber's zone and its depth below the ground (mm), for the brood query. */
export interface BroodChamberDepth {
  readonly zone: number;
  readonly depthMm: number;
}

/**
 * The brood chambers' zone ids (M2-02), for where the young may lie; a dug brood chamber
 * (M3-02) joins them, so the nurses may move the young there.
 */
export function liveBroodZones(zones: NestZones): number[] {
  const ids: number[] = [];
  const add = (zone: Zone) => {
    if (zone.purpose === 'brood') ids.push(zone.id);
  };
  for (const zone of zones.list) add(zone);
  zones.listen(add);
  return ids;
}

/** The brood chambers by depth, shallowest first (the debug panel, M2-02), as they grow. */
export function liveBroodChambers(zones: NestZones): BroodChamberDepth[] {
  const chambers: BroodChamberDepth[] = [];
  const add = (zone: Zone) => {
    if (zone.purpose !== 'brood') return;
    const depthMm = (NEST_SLICE.depthVoxels - 1 - zone.y) * NEST_SLICE.voxelMm;
    chambers.push({ zone: zone.id, depthMm });
    chambers.sort((a, b) => a.depthMm - b.depthMm);
  };
  for (const zone of zones.list) add(zone);
  zones.listen(add);
  return chambers;
}

/** A dug chamber's soil joins the moisture fields' zones (M3-02). */
export function followMoisture(zones: NestZones, rules: MoistureRules): void {
  zones.listen((zone) => addZoneCells(rules.layout, zone));
}

/** The nest architect that sizes and checks the player's chambers (M3-02). */
export function nestArchitect(grid: VoxelGridView, materials: SoilMaterialTable): NestArchitect {
  const { marks, chambers } = LABOR_BALANCE.dig;
  return new NestArchitect({
    grid,
    materials,
    rules: chambers,
    limits: {
      maxMarks: marks.maxMarks,
      roofVoxels: marks.roofVoxels,
      depthVoxels: NEST_SLICE.chamberDepthVoxels,
    },
  });
}
