import { ScanMaps } from '@view3d/gfx/realistic/ScanMaps';
import { Texture } from '@view3d/gfx/three';
import { type CutFace, NestDetails } from '@view3d/soil/NestDetails';
import { describe, expect, it } from 'vitest';

const maps = () =>
  new ScanMaps({ color: new Texture(), normal: new Texture(), arm: new Texture() });

function face(solidAt: CutFace['solidAt']): CutFace {
  return { widthMm: 300, heightMm: 200, z: 12, solidAt };
}

describe('NestDetails', () => {
  it('goes with the soil that is dug away, and stays elsewhere', () => {
    let dugBelow = 0;
    const details = new NestDetails(
      face((_, y) => y > dugBelow),
      maps(),
    );
    const [roots, pebbles] = [details.rootTriangles, details.pebbleCount];
    expect(roots).toBeGreaterThan(0);
    expect(pebbles).toBeGreaterThan(20);

    dugBelow = 180;
    details.follow();
    expect(details.rootTriangles).toBeLessThan(roots);
    expect(details.rootTriangles).toBeGreaterThan(0);
    expect(details.pebbleCount).toBeLessThan(pebbles);

    dugBelow = 1_000;
    details.follow();
    expect(details.rootTriangles).toBe(0);
    expect(details.pebbleCount).toBe(0);
  });

  it('ends a root at the first hollow, also when there is soil below it', () => {
    const whole = new NestDetails(
      face((_, y) => y < 200),
      maps(),
    );
    const cut = new NestDetails(
      face((_, y) => y < 200 && !(y > 185 && y < 190)),
      maps(),
    );
    expect(cut.rootTriangles).toBeLessThan(whole.rootTriangles / 2);
  });
});
