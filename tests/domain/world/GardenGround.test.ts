import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(GARDEN_PATCH);
const { entrance } = GARDEN_PATCH;

describe('GardenGround', () => {
  it('samples the blueprint on a grid of its cell size', () => {
    expect(ground.terrain.cells).toBe(GARDEN_PATCH.sizeMm / GARDEN_PATCH.cellMm);
    expect(ground.terrain.sizeMm).toBe(GARDEN_PATCH.sizeMm);
    const c = ground.terrain.cellMm;
    const x = -ground.halfMm + 37 * c;
    const z = -ground.halfMm + 51 * c;
    expect(ground.terrain.heightAt(x, z)).toBeCloseTo(ground.shapeHeight(x, z), 4);
  });

  it('is flat at the patch edge, so the skirt meets it', () => {
    const half = ground.halfMm;
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      expect(ground.terrain.heightAt(half, t * half)).toBeCloseTo(0, 3);
      expect(ground.terrain.heightAt(t * half, -half)).toBeCloseTo(0, 3);
    }
  });

  it('digs a hole at the entrance inside a raised mound', () => {
    const h = (dx: number) => ground.terrain.heightAt(entrance.x + dx, entrance.z);
    expect(h(0)).toBeLessThan(-entrance.holeDepthMm / 2);
    expect(h(entrance.moundRadiusMm)).toBeGreaterThan(entrance.moundHeightMm / 2);
    expect(ground.mound(entrance.x, entrance.z)).toBe(1);
    expect(ground.mound(entrance.x + 150, entrance.z)).toBeLessThan(0.01);
    expect(ground.hole(entrance.x, entrance.z)).toBe(1);
    expect(ground.hole(entrance.x + 40, entrance.z)).toBeLessThan(0.01);
  });

  it('has a lawn on the far side and bare soil in front', () => {
    expect(ground.lawn(0, -200)).toBeGreaterThan(0.9);
    expect(ground.lawn(0, 200)).toBeLessThan(0.1);
  });

  it('turns stones and plants into obstacles, none on the entrance or the midden', () => {
    expect(ground.obstacles).toHaveLength(GARDEN_PATCH.stones.length + GARDEN_PATCH.plants.length);
    const { midden } = GARDEN_PATCH;
    for (const o of ground.obstacles) {
      expect(Math.hypot(o.x - entrance.x, o.z - entrance.z)).toBeGreaterThan(o.radius + 30);
      expect(Math.hypot(o.x - midden.x, o.z - midden.z)).toBeGreaterThan(
        o.radius + midden.radiusMm,
      );
      expect(Math.max(Math.abs(o.x), Math.abs(o.z)) + o.radius).toBeLessThan(ground.halfMm);
    }
  });

  it('keeps stones and plants apart and the leaves off the entrance', () => {
    const obstacles = ground.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      for (let j = i + 1; j < obstacles.length; j++) {
        const a = obstacles[i];
        const b = obstacles[j];
        if (!a || !b) continue;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
      }
    }
    for (const leaf of GARDEN_PATCH.leaves) {
      expect(Math.hypot(leaf.x - entrance.x, leaf.z - entrance.z)).toBeGreaterThan(40);
      expect(Math.max(Math.abs(leaf.x), Math.abs(leaf.z))).toBeLessThan(ground.halfMm);
    }
  });

  it('stands a plant on the lowest ground under its middle', () => {
    const ground = new GardenGround(GARDEN_PATCH);
    const plant = GARDEN_PATCH.plants[0];
    const base = ground.plantBase(plant);
    const reach = plant.radiusMm / 2;
    expect(base).toBe(ground.lowestUnder(plant.x, plant.z, reach));
    expect(base).toBeLessThanOrEqual(ground.terrain.heightAt(plant.x, plant.z));
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const x = plant.x + Math.cos(angle) * reach;
      const z = plant.z + Math.sin(angle) * reach;
      expect(base).toBeLessThanOrEqual(ground.terrain.heightAt(x, z));
    }
  });

  it('is the same garden every time', () => {
    const again = new GardenGround(GARDEN_PATCH);
    for (const [x, z] of [
      [0, 0],
      [-120, 77],
      [201, -33],
    ] as const) {
      expect(again.terrain.heightAt(x, z)).toBe(ground.terrain.heightAt(x, z));
    }
  });
});
