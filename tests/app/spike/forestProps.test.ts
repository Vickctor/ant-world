import { ForestGround } from '@app/spike/ForestGround';
import { buildGardenProps } from '@app/spike/gardenProps';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { SeededRng } from '@domain/core/SeededRng';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const CLEARING_HALF_MM = GARDEN_PATCH.sizeMm / 2;
const patch = buildGardenProps(new GardenGround(GARDEN_PATCH), new SeededRng(2));
const forestGround = new ForestGround({ ...GARDEN_PATCH, sizeMm: 2_000 });
const forest = buildGardenProps(forestGround, new SeededRng(2), CLEARING_HALF_MM);

describe('the forest round the old patch (M7-01)', () => {
  it('adds nothing while the ground is the old patch alone', () => {
    expect(
      buildGardenProps(new GardenGround(GARDEN_PATCH), new SeededRng(2), CLEARING_HALF_MM),
    ).toEqual(patch);
  });

  it('fills the ring round the clearing with many more triangles', () => {
    expect(forest.mesh.positions.length).toBeGreaterThan(patch.mesh.positions.length * 5);
    for (const value of forest.mesh.positions) expect(Number.isFinite(value)).toBe(true);
    for (const value of forest.mesh.normals) expect(Number.isFinite(value)).toBe(true);
  });

  it('puts its obstacles in the forest, on the ground', () => {
    const outside = forest.exclusions.filter(
      (c) => Math.max(Math.abs(c.x), Math.abs(c.z)) > CLEARING_HALF_MM,
    );
    // Both trunks, the logs and the forest stones.
    expect(outside.length).toBeGreaterThan(20);
    for (const c of forest.exclusions) {
      expect(Math.max(Math.abs(c.x), Math.abs(c.z))).toBeLessThanOrEqual(forestGround.halfMm);
    }
  });

  it('keeps the old patch where it was', () => {
    expect(forest.aphidPlant).toEqual(patch.aphidPlant);
    const inside = forest.exclusions.filter(
      (c) => Math.max(Math.abs(c.x), Math.abs(c.z)) <= CLEARING_HALF_MM * 0.9,
    );
    expect(inside.length).toBeGreaterThan(2);
  });

  it('is deterministic per seed', () => {
    expect(buildGardenProps(forestGround, new SeededRng(2), CLEARING_HALF_MM)).toEqual(forest);
  });
});
