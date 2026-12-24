import { BROOD_BALANCE } from '@content/balance/brood';
import { LABOR_BALANCE } from '@content/balance/labor';
import { STORE_ROOM } from '@content/balance/needs';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { addShaftCells, addZoneCells, type MoistureRules } from '@domain/climate/MoistureRules';
import { BroodChambers } from '@domain/colony/BroodChambers';
import { StoreRoom } from '@domain/colony/StoreRoom';
import { NestArchitect } from '@domain/nest/NestArchitect';
import type { NestDoors } from '@domain/nest/NestDoors';
import { SUN_BOX } from '@domain/nest/SunChamber';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { NestZones } from '@domain/world/NestZones';
import { keepsBrood, type Zone } from '@domain/world/Zone';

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
    if (keepsBrood(zone)) ids.push(zone.id);
  };
  for (const zone of zones.list) add(zone);
  zones.listen(add);
  return ids;
}

/** The brood chambers by depth, shallowest first (the debug panel, M2-02), as they grow. */
export function liveBroodChambers(zones: NestZones): BroodChamberDepth[] {
  const chambers: BroodChamberDepth[] = [];
  const add = (zone: Zone) => {
    if (!keepsBrood(zone)) return;
    const depthMm = (NEST_SLICE.depthVoxels - 1 - zone.y) * NEST_SLICE.voxelMm;
    chambers.push({ zone: zone.id, depthMm });
    chambers.sort((a, b) => a.depthMm - b.depthMm);
  };
  for (const zone of zones.list) add(zone);
  zones.listen(add);
  return chambers;
}

/** A dug chamber's soil joins the moisture fields' zones (M3-02), a second shaft lets rain in. */
export function followMoisture(zones: NestZones, doors: NestDoors, rules: MoistureRules): void {
  doors.follow(({ xVoxel }) => addShaftCells(rules.layout, xVoxel, MOISTURE_BALANCE));
  zones.listen((zone) => addZoneCells(rules.layout, zone));
}

/** The chambers' room, as they are dug (M3-02c). */
export interface ChamberRooms {
  readonly brood: BroodChambers;
  readonly store: StoreRoom;
}

/** What the nest's chambers hold: the young, and the food (M3-02c, ADR-0056). */
export function chamberRooms(zones: readonly Zone[], roomy: () => number): ChamberRooms {
  const { voxelMm, chamberDepthVoxels, entranceXVoxel, depthVoxels } = NEST_SLICE;
  const scale = { voxelMm, depthVoxels: chamberDepthVoxels };
  const entrance = { x: entranceXVoxel, y: depthVoxels - 1 };
  return {
    brood: new BroodChambers(zones, scale, BROOD_BALANCE.room, roomy),
    store: new StoreRoom(zones, scale, STORE_ROOM, entrance),
  };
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
    reserved: SUN_BOX,
  });
}
