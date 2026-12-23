import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { ashore, inWater } from '@domain/world/Pools';
import { describe, expect, it } from 'vitest';

describe('the pool in the hollow (M9-01e)', () => {
  const ground = new GardenGround(FOREST);
  const [pool] = FOREST.pools;

  it('covers the hollow with shallow water, inside its circle', () => {
    expect(ground.waterDepth(pool.x, pool.z)).toBeGreaterThan(3);
    expect(ground.waterDepth(pool.x, pool.z)).toBeLessThan(12);
    expect(ground.waterDepth(FOREST.entrance.x, FOREST.entrance.z)).toBe(0);
    expect(ground.water.length).toBeGreaterThan(40);
    // The shore is the ground's own: the water never ends at the circle's edge.
    for (let k = 0; k < 72; k++) {
      const angle = (k / 72) * Math.PI * 2;
      const [x, z] = [pool.x + Math.cos(angle) * 48, pool.z + Math.sin(angle) * 48];
      expect(ground.shapeHeight(x, z)).toBeGreaterThan(pool.levelMm - 0.6);
    }
  });

  it('has nothing of the garden standing in it, and is an obstacle', () => {
    const { stones, leaves, plants, midden, entrance } = FOREST;
    for (const { x, z } of [...stones, ...leaves, ...plants, midden, entrance]) {
      expect(inWater(ground.water, x, z, 4)).toBe(false);
    }
    expect(ground.obstacles).toEqual(expect.arrayContaining([...ground.water]));
  });

  it('puts what is in it on the nearest shore, and leaves the rest', () => {
    expect(ashore(ground.water, 0, 0, 4)).toEqual({ x: 0, z: 0 });
    const to = ashore(ground.water, pool.x + 10, pool.z, 4);
    expect(inWater(ground.water, to.x, to.z, 4)).toBe(false);
    expect(Math.hypot(to.x - pool.x, to.z - pool.z)).toBeLessThan(60);
  });
});
