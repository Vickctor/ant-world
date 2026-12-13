import { SurfaceAnts } from '@app/spike/SurfaceAnts';
import { SyntheticTerrain } from '@app/spike/SyntheticTerrain';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { SeededRng } from '@domain/core/SeededRng';
import { CROWD_FLOATS_PER_ANT } from '@view3d/crowd/AntCrowdView';
import { bakePlaceholderClips, rotate } from '@view3d/crowd/syntheticClips';
import { describe, expect, it } from 'vitest';

const TABLE = bakePlaceholderClips();
const COUNT = 64;
const terrain = new SyntheticTerrain({ ...GARDEN_PATCH, cellMm: 10 }, new SeededRng(1));
const STONE = { x: -60, z: 60, radius: 20 };
const ROAM = {
  halfMm: 200,
  centre: GARDEN_PATCH.entranceMm,
  spreadMm: 100,
  obstacles: [STONE],
};

function run(seed: number, steps: number): Float32Array {
  const ants = new SurfaceAnts(
    COUNT,
    terrain,
    ROAM,
    { table: TABLE, scale: 1.33 },
    new SeededRng(seed),
  );
  const instances = new Float32Array(COUNT * CROWD_FLOATS_PER_ANT);
  for (let i = 0; i < steps; i++) ants.update(1 / 60, instances);
  return instances;
}

describe('SurfaceAnts', () => {
  const instances = run(1, 900);

  it('keeps every ant on the ground, inside the area and out of obstacles', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = i * CROWD_FLOATS_PER_ANT;
      const x = instances[o] ?? 0;
      const z = instances[o + 2] ?? 0;
      expect(Math.abs(x)).toBeLessThanOrEqual(ROAM.halfMm);
      expect(Math.abs(z)).toBeLessThanOrEqual(ROAM.halfMm);
      expect(instances[o + 1]).toBeCloseTo(terrain.heightAt(x, z), 4);
      expect(Math.hypot(x - STONE.x, z - STONE.z)).toBeGreaterThanOrEqual(STONE.radius);
    }
  });

  it('stands every ant on the ground normal, facing along the ground', () => {
    const normal = new Float32Array(3);
    for (let i = 0; i < COUNT; i++) {
      const o = i * CROWD_FLOATS_PER_ANT;
      const q = Array.from(instances.subarray(o + 4, o + 8));
      expect(Math.hypot(...q)).toBeCloseTo(1, 5);
      terrain.normalAt(instances[o] ?? 0, instances[o + 2] ?? 0, normal);
      const up = rotate(q, [0, 1, 0]);
      const forward = rotate(q, [0, 0, 1]);
      for (let k = 0; k < 3; k++) expect(up[k]).toBeCloseTo(normal[k] ?? 0, 4);
      const across =
        forward[0] * (normal[0] ?? 0) +
        forward[1] * (normal[1] ?? 0) +
        forward[2] * (normal[2] ?? 0);
      expect(across).toBeCloseTo(0, 4);
    }
  });

  it('is deterministic per seed', () => {
    expect(run(1, 900)).toEqual(instances);
    expect(run(2, 900)).not.toEqual(instances);
  });
});
