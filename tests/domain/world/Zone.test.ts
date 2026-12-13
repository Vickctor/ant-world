import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { buildNestGrid } from '@domain/soil/NestBlueprint';
import { AIR, SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { nestZones, zoneFor } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

const zones = nestZones(NEST_SLICE);
const grid = buildNestGrid(NEST_SLICE, new SoilMaterialTable(SOIL_MATERIALS));

describe('nestZones', () => {
  it('gives the starting nest a brood chamber and a store chamber', () => {
    const brood = zoneFor(zones, 'brood');
    const store = zoneFor(zones, 'store');
    expect(brood).not.toBeNull();
    expect(store).not.toBeNull();
    expect(zoneFor(zones, 'wintering')).toBeNull();
    expect(zones.map((z) => z.id)).toEqual(zones.map((_, i) => i));
  });

  it('puts the brood deeper than the stores', () => {
    const brood = zoneFor(zones, 'brood');
    const store = zoneFor(zones, 'store');
    expect(brood?.y).toBeLessThan(store?.y ?? 0);
  });

  it('places each zone on a dug-out chamber that opens to the cut face', () => {
    const front = grid.sz - 1;
    for (const zone of zones) {
      expect(grid.material(grid.index(zone.x, Math.round(zone.y), front))).toBe(AIR);
      expect(grid.material(grid.index(zone.x, Math.round(zone.y), 0))).not.toBe(AIR);
    }
  });
});
