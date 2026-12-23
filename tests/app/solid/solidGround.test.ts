import { solidGround } from '@app/solid/solidGround';
import { TriangleGround } from '@app/solid/TriangleGround';
import { FOREST } from '@content/blueprints/forest';
import { PlayerGround } from '@domain/player/PlayerGround';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(FOREST);
const things = solidGround(ground);

/** Only the ground and what lies on it: no cells, and nothing too big to climb. */
function walker(): PlayerGround {
  const surface = {
    nearestWalkable: () => 0,
    conform: (from: ArrayLike<number>, _o: number, out: Float32Array) => {
      out[1] = ground.heightAt(from[0] ?? 0, from[2] ?? 0);
      out.set([0, 1, 0], 3);
    },
  };
  return new PlayerGround({
    surface: surface as never,
    ...{ halfMm: ground.halfMm, obstacles: [], clearanceMm: 1.1, far: null, things },
  });
}

describe('the solid things on the ground (M9-07)', () => {
  it('finds the highest triangle over a point, and nothing beside', () => {
    const heap = new TriangleGround(
      [0, 2, 0, 10, 2, 0, 0, 2, 10, 0, 5, 0, 10, 5, 0, 0, 5, 10],
      [0, 1, 2, 3, 4, 5],
      20,
    );
    expect(heap.topAt(2, 2)).toBeCloseTo(5);
    expect(heap.topAt(9, 9)).toBe(Number.NEGATIVE_INFINITY);
    expect(heap.topAt(500, 0)).toBe(Number.NEGATIVE_INFINITY);
  });

  it('takes the ant over every stone of the clearing, never into it, and back to the ground', () => {
    const walk = walker();
    const stones = ground.blueprint.stones.flatMap((stone) => [
      { ...stone, step: 0.3 },
      { ...stone, step: 0.12 },
    ]);
    for (const { x, z, radiusMm, step } of stones) {
      const frame = new Float32Array([x - radiusMm * 2.2, 0, z, 0, 1, 0]);
      walk.settle(frame);
      // She may begin on a twig or a leaf, not under it.
      frame[1] = Math.max(frame[1] ?? 0, things().topAt(frame[0] ?? 0, z));
      let highest = 0;
      let steps = 0;
      while ((frame[0] ?? 0) < x + radiusMm * 2 && steps < 4_000) {
        const [px = 0, py = 0, pz = 0] = frame;
        walk.walk(frame, step, 0);
        const gone = Math.hypot((frame[0] ?? 0) - px, (frame[1] ?? 0) - py, (frame[2] ?? 0) - pz);
        expect(gone).toBeLessThan(1);
        const top = things().topAt(frame[0] ?? 0, frame[2] ?? 0);
        expect(frame[1] ?? 0).toBeGreaterThanOrEqual(top - 0.05);
        highest = Math.max(
          highest,
          (frame[1] ?? 0) - ground.heightAt(frame[0] ?? 0, frame[2] ?? 0),
        );
        expect(frame[4] ?? 0).toBeGreaterThan(0.4);
        steps++;
      }
      expect(steps, `stone at ${x}, ${z}`).toBeLessThan(4_000);
      expect(highest).toBeGreaterThan(radiusMm * 0.2);
    }
  });

  it('holds her still where she stops on a side, and leads her round a stalk', () => {
    const walk = walker();
    const stone = ground.blueprint.stones[0];
    if (!stone) throw new Error('a stone expected');
    const frame = new Float32Array([stone.x - stone.radiusMm * 1.6, 0, stone.z, 0, 1, 0]);
    walk.settle(frame);
    for (let k = 0; k < 60; k++) walk.walk(frame, 0.3, 0);
    const [x, y] = frame;
    for (let k = 0; k < 50; k++) walk.walk(frame, 0, 0);
    expect(frame[0]).toBe(x);
    expect(frame[1]).toBeCloseTo(y ?? 0, 3);

    const { stems } = things();
    expect(stems.length).toBeGreaterThan(100);
    for (const stem of stems.slice(0, 40)) {
      const by = new Float32Array([stem.x - 5, 0, stem.z + 0.1, 0, 1, 0]);
      walk.settle(by);
      for (let k = 0; k < 40; k++) {
        walk.walk(by, 0.25, 0);
        const gap = Math.hypot((by[0] ?? 0) - stem.x, (by[2] ?? 0) - stem.z);
        expect(gap).toBeGreaterThan(stem.radius);
      }
    }
  });
});
