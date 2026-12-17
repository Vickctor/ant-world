import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { LABOR_BALANCE } from '@content/balance/labor';
import { FRESH_SLICE, NEST_SLICE } from '@content/blueprints/nestSlice';
import { NestArchitect } from '@domain/nest/NestArchitect';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { NEST_STARTS, startBlueprint } from '@domain/nest/NestStart';
import { SUN_BOX } from '@domain/nest/SunChamber';
import { buildNestGrid, depthToY } from '@domain/soil/NestBlueprint';
import { AIR } from '@domain/soil/SoilMaterial';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { NestZones } from '@domain/world/NestZones';
import { nestZones } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { MATERIALS } from '../../support/soilFixtures';

function hollows(grid: VoxelGrid): number {
  let air = 0;
  for (let z = 0; z < grid.sz; z++) {
    for (let y = 0; y < grid.sy; y++) {
      for (let x = 0; x < grid.sx; x++) if (grid.materialAt(x, y, z) === AIR) air++;
    }
  }
  return air;
}

describe('the nest’s start (M3-04)', () => {
  it('builds a ready dug nest or one in fresh soil', () => {
    expect(NEST_STARTS).toEqual(['fresh', 'ready']);
    expect(startBlueprint('ready')).toBe(NEST_SLICE);
    expect(startBlueprint('fresh')).toBe(FRESH_SLICE);
  });

  it('starts fresh soil with the shaft and the queen’s founding chamber alone', () => {
    const fresh = buildNestGrid(FRESH_SLICE, MATERIALS);
    const ready = buildNestGrid(NEST_SLICE, MATERIALS);
    expect(hollows(fresh)).toBeGreaterThan(0);
    expect(hollows(fresh)).toBeLessThan(hollows(ready) / 3);
    const zones = nestZones(FRESH_SLICE);
    expect(zones.map((zone) => zone.purpose)).toEqual(['founding']);
  });

  it('keeps the first chamber’s place one the architect takes, below the rain’s reach', () => {
    const grid = buildNestGrid(FRESH_SLICE, MATERIALS);
    const { marks, chambers } = LABOR_BALANCE.dig;
    const architect = new NestArchitect({
      grid,
      materials: MATERIALS,
      rules: chambers,
      limits: {
        maxMarks: marks.maxMarks,
        roofVoxels: marks.roofVoxels,
        depthVoxels: FRESH_SLICE.chamberDepthVoxels,
      },
      reserved: SUN_BOX,
    });
    const { purpose, centre } = FRESH_SLICE.firstChamber;
    const zones = new NestZones(nestZones(FRESH_SLICE), []);
    const y = depthToY(FRESH_SLICE, centre[1]);
    expect(architect.check(new NestDigging(NO_DIGGING), zones, purpose, centre[0], y)).toBeNull();
    expect(centre[1]).toBeGreaterThan(ENTRANCE_BALANCE.inflow.reachVoxels);
  });
});
