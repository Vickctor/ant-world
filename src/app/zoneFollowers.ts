import { BROOD_BALANCE } from '@content/balance/brood';
import { LABOR_BALANCE } from '@content/balance/labor';
import { STORE_ROOM } from '@content/balance/needs';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import {
  addShaftCells,
  addZoneCells,
  type MoistureRules,
  regroupChambers,
} from '@domain/climate/MoistureRules';
import { BroodChambers } from '@domain/colony/BroodChambers';
import { StoreRoom } from '@domain/colony/StoreRoom';
import { ChamberTurns } from '@domain/nest/ChamberTurns';
import { NestArchitect } from '@domain/nest/NestArchitect';
import type { NestDoors } from '@domain/nest/NestDoors';
import { SUN_BOX } from '@domain/nest/SunChamber';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { NestZones } from '@domain/world/NestZones';
import { hollowChambers, keepsBrood, type Zone, type ZoneScale } from '@domain/world/Zone';
import type { RestoredWorld } from './restoreWorld';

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
  const fill = () => {
    ids.length = 0;
    for (const zone of zones.list) if (keepsBrood(zone)) ids.push(zone.id);
  };
  fill();
  zones.listen(fill);
  zones.listenChanges(fill);
  return ids;
}

/** The brood chambers by depth, shallowest first (the debug panel, M2-02), as they grow. */
export function liveBroodChambers(zones: NestZones): BroodChamberDepth[] {
  const chambers: BroodChamberDepth[] = [];
  const fill = () => {
    chambers.length = 0;
    for (const zone of zones.list) {
      if (!keepsBrood(zone)) continue;
      const depthMm = (NEST_SLICE.depthVoxels - 1 - zone.y) * NEST_SLICE.voxelMm;
      chambers.push({ zone: zone.id, depthMm });
    }
    chambers.sort((a, b) => a.depthMm - b.depthMm);
  };
  fill();
  zones.listen(fill);
  zones.listenChanges(fill);
  return chambers;
}

/** A dug chamber's soil joins the moisture fields' zones (M3-02), a second shaft lets rain in. */
export function followMoisture(zones: NestZones, doors: NestDoors, rules: MoistureRules): void {
  doors.follow(({ xVoxel }) => addShaftCells(rules.layout, xVoxel, MOISTURE_BALANCE));
  zones.listen((zone) => addZoneCells(rules.layout, zone));
  zones.listenChanges(() => regroupChambers(rules.layout, zones.list));
}

/** The nest slice's size, for the chambers' room. */
export const CHAMBER_SCALE: ZoneScale = {
  voxelMm: NEST_SLICE.voxelMm,
  depthVoxels: NEST_SLICE.chamberDepthVoxels,
};

/** The chambers' room, as they are dug (M3-02c). */
export interface ChamberRooms {
  readonly brood: BroodChambers;
  readonly store: StoreRoom;
}

/** What the nest's chambers hold: the young, and the food (M3-02c, ADR-0056). */
export function chamberRooms(zones: readonly Zone[], roomy: () => number): ChamberRooms {
  const { entranceXVoxel, depthVoxels } = NEST_SLICE;
  const scale = CHAMBER_SCALE;
  const entrance = { x: entranceXVoxel, y: depthVoxels - 1 };
  return {
    brood: new BroodChambers(zones, scale, BROOD_BALANCE.room, roomy),
    store: new StoreRoom(zones, scale, STORE_ROOM, entrance),
  };
}

/** Giving the chambers another purpose (M8-23), for the command and the chambers' cards. */
export function chamberTurns(world: Pick<RestoredWorld, 'blueprint' | 'rooms'>): ChamberTurns {
  const { maxZones } = LABOR_BALANCE.dig.chambers;
  return new ChamberTurns(world.rooms.store, hollowChambers(world.blueprint), maxZones);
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
