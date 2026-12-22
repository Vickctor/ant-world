import { crownCover } from '@view3d/gfx/CanopyShade';
import { describe, expect, it } from 'vitest';

describe('crownCover', () => {
  it('is full under a crown’s middle and none beyond its reach', () => {
    const cover = crownCover([{ x: 500, z: -500, reachMm: 400 }], 1_000, 40);
    const at = (x: number, z: number) =>
      cover[Math.floor((z + 1_000) / 50) * 40 + Math.floor((x + 1_000) / 50)] ?? -1;
    expect(at(500, -500)).toBeGreaterThan(0.98);
    expect(at(750, -500)).toBeGreaterThan(0.2);
    expect(at(-500, 500)).toBe(0);
  });
});
