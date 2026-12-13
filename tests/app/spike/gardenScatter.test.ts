import { buildGardenProps } from '@app/spike/gardenProps';
import { placeGrassTufts } from '@app/spike/grassPlacement';
import { SyntheticTerrain } from '@app/spike/SyntheticTerrain';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { SeededRng } from '@domain/core/SeededRng';
import { GRASS_FLOATS_PER_TUFT } from '@view3d/garden/GrassField';
import { describe, expect, it } from 'vitest';

const terrain = new SyntheticTerrain({ ...GARDEN_PATCH, cellMm: 10 }, new SeededRng(1));
const props = buildGardenProps(terrain, new SeededRng(2));

describe('buildGardenProps', () => {
  it('makes flat-shaded triangles with a colour per vertex', () => {
    const vertices = props.mesh.positions.length / 3;
    expect(vertices % 3).toBe(0);
    expect(vertices).toBeGreaterThan(300);
    expect(props.mesh.normals.length).toBe(vertices * 3);
    expect(props.mesh.colors.length).toBe(vertices * 3);
  });

  it('keeps the props off the entrance', () => {
    const [ex, ez] = GARDEN_PATCH.entranceMm;
    for (const c of props.exclusions) {
      expect(Math.hypot(c.x - ex, c.z - ez)).toBeGreaterThan(c.radius);
    }
  });

  it('is deterministic per seed', () => {
    expect(buildGardenProps(terrain, new SeededRng(2))).toEqual(props);
  });
});

describe('placeGrassTufts', () => {
  const tufts = placeGrassTufts(terrain, props.exclusions, 100, 400, new SeededRng(3));

  it('places tufts on the lawn only, off the props, on the ground', () => {
    expect(tufts.count).toBeGreaterThan(500);
    expect(tufts.data.length).toBe(tufts.count * GRASS_FLOATS_PER_TUFT);
    for (let i = 0; i < tufts.count; i++) {
      const o = i * GRASS_FLOATS_PER_TUFT;
      const x = tufts.data[o] ?? 0;
      const z = tufts.data[o + 2] ?? 0;
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(400);
      expect(terrain.lawn(x, z)).toBeGreaterThan(0);
      expect(tufts.data[o + 1]).toBeCloseTo(terrain.heightAt(x, z), 4);
      for (const c of props.exclusions) {
        expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThanOrEqual(c.radius);
      }
      expect(tufts.rank[i]).toBeGreaterThanOrEqual(0);
      expect(tufts.rank[i]).toBeLessThan(1);
    }
  });

  it('scales with the density', () => {
    const double = placeGrassTufts(terrain, props.exclusions, 200, 400, new SeededRng(3));
    expect(double.count / tufts.count).toBeGreaterThan(1.8);
    expect(double.count / tufts.count).toBeLessThan(2.2);
    expect(placeGrassTufts(terrain, props.exclusions, 0, 400, new SeededRng(3)).count).toBe(0);
  });
});
