import { Lens } from '@app/scene/Lens';
import { describe, expect, it } from 'vitest';

function settled(distanceMm: number, sharp: boolean, lens = new Lens()): Lens {
  for (let k = 0; k < 300; k++) lens.update(1 / 60, distanceMm, sharp);
  return lens;
}

describe('Lens', () => {
  it('blurs only close to the ground', () => {
    expect(settled(620, false).blur).toBe(0);
    expect(settled(150, false).blur).toBe(0);
    expect(settled(45, false).blur).toBeGreaterThan(settled(120, false).blur);
  });

  it('is sharp while the player gives an order, and gets there smoothly', () => {
    const lens = settled(45, false);
    const before = lens.blur;
    lens.update(1 / 60, 45, true);
    expect(lens.blur).toBeLessThan(before);
    expect(lens.blur).toBeGreaterThan(0);
    expect(settled(45, true, lens).blur).toBe(0);
  });
});
