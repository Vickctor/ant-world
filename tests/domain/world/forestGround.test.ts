import { FOREST } from '@content/blueprints/forest';
import { beyondClearing, clearingSide } from '@domain/world/ForestLayout';
import { GardenGround } from '@domain/world/GardenGround';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { describe, expect, it } from 'vitest';

const { forest } = FOREST;

describe('the 2 m forest’s ground, worked out quickly (ADR-0120)', () => {
  it('tells the clear side of the clearing’s edge as the wavy edge itself does', () => {
    let near = 0;
    const wrong: number[] = [];
    for (let x = -1_000; x <= 1_000; x += 13) {
      for (let z = -1_000; z <= 1_000; z += 13) {
        const side = clearingSide(forest, x, z, 40);
        const out = beyondClearing(forest, x, z);
        if (side === 0) near++;
        else if (side > 0 ? out < 40 : out > 0) wrong.push(x, z);
      }
    }
    expect(wrong).toEqual([]);
    expect(near).toBeLessThan((2_000 / 13) ** 2 / 3);
  });

  it('blocks exactly the cells whose centre an obstacle reaches', () => {
    const { terrain, obstacles } = new GardenGround(FOREST);
    const nav = new SurfaceNav(terrain, 10, obstacles, 2);
    const wrong: number[] = [];
    for (let j = 1; j < nav.side - 1; j++) {
      for (let i = 1; i < nav.side - 1; i++) {
        const x = -terrain.halfMm + (i + 0.5) * nav.cellMm;
        const z = -terrain.halfMm + (j + 0.5) * nav.cellMm;
        const reached = obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + 2);
        if (nav.isWalkable(i + j * nav.side) === reached) wrong.push(i + j * nav.side);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('gives a twin the same shape and forest, but its own raised soil', () => {
    const ground = new GardenGround(FOREST);
    const twin = new GardenGround(FOREST, null, ground);
    expect(twin.forest).toBe(ground.forest);
    expect(twin.terrain).not.toBe(ground.terrain);
    expect(twin.heightAt(120, -80)).toBe(ground.heightAt(120, -80));
  });
});
