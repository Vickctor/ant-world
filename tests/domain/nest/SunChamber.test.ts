import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { isSunBox, SUN_BOX, SunChamber, sunZoneOf } from '@domain/nest/SunChamber';
import { NestZones } from '@domain/world/NestZones';
import { nestZones } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

describe('SunChamber', () => {
  it('lies under the garden’s flat stone, in the slice’s plane', () => {
    const { entrance, stones } = GARDEN_PATCH;
    const [x] = NEST_SLICE.sunChamber.centre;
    const gardenX = entrance.x + (x - NEST_SLICE.entranceXVoxel) * NEST_SLICE.voxelMm;
    const stone = stones.find((s) => s.x === gardenX && s.z === entrance.z);
    expect(stone?.variant).toBe(1);
    const halfMm = NEST_SLICE.sunChamber.radii[0] * NEST_SLICE.voxelMm;
    expect(stone?.radiusMm).toBeGreaterThanOrEqual(halfMm);
  });

  it('is known from the moment it is dug, and is warmer in sunny weather only', () => {
    const zones = new NestZones(nestZones(NEST_SLICE), []);
    const sun = new SunChamber(zones.list);
    expect(sun.zone).toBe(-1);
    expect(sun.pupaeIn('clear')).toBe(-1);
    expect(sun.warmerC(-1, 'clear')).toBe(0);
    zones.addChamber('brood', { x0: 10, y0: 5, x1: 22, y1: 11 });
    expect(sun.zone).toBe(-1);
    const zone = zones.addChamber('brood', SUN_BOX);
    expect(isSunBox(SUN_BOX)).toBe(true);
    expect(sun.zone).toBe(zone.id);
    expect(sunZoneOf(zones.list)).toBe(zone.id);
    expect(sun.warmerC(zone.id, 'clear')).toBe(UPGRADE_BALANCE.upgrades.sunChamber.warmerC.clear);
    expect(sun.warmerC(zone.id, 'rain')).toBe(0);
    expect(sun.warmerC(zone.id - 1, 'clear')).toBe(0);
    expect(sun.pupaeIn('overcast')).toBe(zone.id);
    expect(sun.pupaeIn('heat')).toBe(-1);
  });
});
