import { pickUpright } from '@view3d/picking/uprightPick';
import { describe, expect, it } from 'vitest';

/** A ray from (x, y, z) towards (dx, dy, dz), normalised. */
function ray(origin: number[], dir: number[]) {
  const length = Math.hypot(dir[0] ?? 0, dir[1] ?? 0, dir[2] ?? 0);
  return { origin, dir: dir.map((d) => d / length) };
}

// Two trunks on the x axis and a low stone in front of them: x, z, radius, bottom, top.
const CYLINDERS = [100, 0, 10, -20, 1_800, 300, 0, 10, -20, 1_800, 50, 0, 5, -20, 3];

describe('the forest things under the pointer (M5-02e)', () => {
  it('finds the nearest upright the ray meets', () => {
    const level = ray([0, 50, 0], [1, 0, 0]);
    expect(pickUpright(level, CYLINDERS, Number.POSITIVE_INFINITY)).toBe(0);
    const back = ray([400, 50, 0], [-1, 0, 0]);
    expect(pickUpright(back, CYLINDERS, Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('misses beside a trunk, above its top and below its foot', () => {
    expect(pickUpright(ray([0, 50, 20], [1, 0, 0]), CYLINDERS, Infinity)).toBe(-1);
    expect(pickUpright(ray([0, 2_000, 0], [1, 0, 0]), CYLINDERS, Infinity)).toBe(-1);
    expect(pickUpright(ray([0, -50, 0], [1, 0, 0]), CYLINDERS, Infinity)).toBe(-1);
  });

  it('finds a low thing from above, through its top, and one straight under the eye', () => {
    expect(pickUpright(ray([0, 100, 0], [50, -100, 0]), CYLINDERS, Infinity)).toBe(2);
    expect(pickUpright(ray([50, 100, 2], [0, -1, 0]), CYLINDERS, Infinity)).toBe(2);
    expect(pickUpright(ray([50, 100, 8], [0, -1, 0]), CYLINDERS, Infinity)).toBe(-1);
  });

  it('stops where the ground is met first', () => {
    const level = ray([0, 50, 0], [1, 0, 0]);
    expect(pickUpright(level, CYLINDERS, 80)).toBe(-1);
    expect(pickUpright(level, CYLINDERS, 95)).toBe(0);
  });
});
