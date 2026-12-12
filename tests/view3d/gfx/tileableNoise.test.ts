import { tileableNoise } from '@view3d/gfx/tileableNoise';
import { describe, expect, it } from 'vitest';

describe('tileableNoise', () => {
  const size = 64;
  const noise = tileableNoise(size, 3, 3, 4);

  it('is deterministic per seed', () => {
    expect(tileableNoise(size, 3, 3, 4)).toEqual(noise);
    expect(tileableNoise(size, 4, 3, 4)).not.toEqual(noise);
  });

  it('uses most of the 8-bit range', () => {
    expect(Math.max(...noise) - Math.min(...noise)).toBeGreaterThan(100);
  });

  it('tiles: the last column and row continue into the first', () => {
    const at = (x: number, y: number) => noise[y * size + x] ?? 0;
    let seam = 0;
    let inner = 0;
    for (let i = 0; i < size; i++) {
      seam += Math.abs(at(size - 1, i) - at(0, i)) + Math.abs(at(i, size - 1) - at(i, 0));
      inner += Math.abs(at(10, i) - at(11, i)) + Math.abs(at(i, 10) - at(i, 11));
    }
    expect(seam).toBeLessThan(inner * 2);
  });
});
